package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"math/big"
	"net/http"
	"path/filepath"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	_ "github.com/lib/pq"
	"github.com/rs/cors"
	"golang.org/x/crypto/bcrypt"
)

// --- KONFIGURASI DATABASE ---
const dbConnString = "postgres://linkqu_user:123456@127.0.0.1:5432/linkqu_db?sslmode=disable"

// --- KONFIGURASI R2 (CLOUDFLARE) ---
const (
	R2AccountId       = "eff4feb3ac390bb7f8b60160ef03db67"                                 // Contoh: eff4feb...
	R2AccessKeyId     = "45fabd6c2a1994c63569da49caa6fe53"                                 // Dari API Token R2
	R2SecretAccessKey = "dd6fbeb0154d4100e8341cab4d4a85a2b078a879b4eae0eedb84ddd3c53be30d" // Dari API Token R2
	R2BucketName      = "linkqu-storage"                                                   // Nama Bucket
	R2PublicUrl       = "https://cdn.linkqu.oedtang.app"              // Public URL R2 (tanpa slash di akhir)
)

var db *sql.DB
var s3Client *s3.Client

// --- STRUCTS ---
type RegisterRequest struct {
	Name     string `json:"name"`
	Username string `json:"username"`
	Email    string `json:"email"`
	Password string `json:"password"`
	Address  string `json:"address"`
	GoogleID string `json:"googleId"`
	PhotoURL string `json:"photoUrl"`
}

type LoginRequest struct {
	Identifier string `json:"identifier"`
	Password   string `json:"password"`
}

type VerifyOTPRequest struct {
	Email string `json:"email"`
	OTP   string `json:"otp"`
}

type CheckGoogleRequest struct {
	GoogleID string `json:"google_id"`
}

type CheckEmailRequest struct {
	Email string `json:"email"`
}

type UpdateProfileRequest struct {
	Email    string `json:"email"`
	Name     string `json:"name"`
	Username string `json:"username"`
	Address  string `json:"address"`
	PhotoURL string `json:"photoUrl"`
}

type ChangePasswordRequest struct {
	Email       string `json:"email"`
	OldPassword string `json:"oldPassword"`
	NewPassword string `json:"newPassword"`
}

type UserData struct {
	ID                    int            `json:"id"`
	Name                  string         `json:"name"`
	Username              string         `json:"username"`
	Email                 string         `json:"email"`
	PhotoURL              sql.NullString `json:"photoUrl"`
	Address               sql.NullString `json:"address"`
	Token                 string         `json:"token,omitempty"`
	ProfileViews          int            `json:"profileViews"`
	TotalHistoricalClicks int            `json:"totalHistoricalClicks"`
}

type PageItem struct {
	ID           int            `json:"id"`
	UserID       int            `json:"userId"`
	Type         string         `json:"type"` // 'link', 'image', 'video', 'text'
	Title        string         `json:"title"`
	Url          sql.NullString `json:"url"`
	ThumbnailUrl sql.NullString `json:"thumbnailUrl"`
	SortOrder    int            `json:"sortOrder"`
	ClickCount   int            `json:"clickCount"`
}

type AddItemRequest struct {
	Email        string `json:"email"`
	Type         string `json:"type"`
	Title        string `json:"title"`
	Url          string `json:"url"`
	ThumbnailUrl string `json:"thumbnailUrl"`
}

type ReorderRequest struct {
	Email string `json:"email"`
	Items []int  `json:"items"`
}

type GetItemsRequest struct {
	Email string `json:"email"`
}

type GetStatsRequest struct {
	Email string `json:"email"`
	Date  string `json:"date"` // Format YYYY-MM-DD
}

type UpdateItemRequest struct {
	ID           int    `json:"id"`
	UserID       int    `json:"userId"`
	Type         string `json:"type"`
	Title        string `json:"title"`
	Url          string `json:"url"`
	ThumbnailUrl string `json:"thumbnailUrl"`
}

type DeleteItemRequest struct {
	ID    int    `json:"id"`
	Email string `json:"email"`
}

type PublicPageRequest struct {
	Username string `json:"username"`
}

type PublicPageResponse struct {
	User  UserData   `json:"user"`
	Items []PageItem `json:"items"`
}

type TrackViewRequest struct {
	Username string `json:"username"`
}

type TrackClickRequest struct {
	ItemID int `json:"itemId"`
}

type DailyStat struct {
	Date   string `json:"date"`
	Views  int    `json:"views"`
	Clicks int    `json:"clicks"`
}

func main() {
	var err error

	// 1. Konek Database
	db, err = sql.Open("postgres", dbConnString)
	if err != nil {
		log.Fatal(err)
	}
	if err = db.Ping(); err != nil {
		log.Fatal("Gagal konek DB:", err)
	}
	fmt.Println("Database Terhubung di Port 5433!")

	// 2. Init R2 Cloudflare
	initR2()
	startCleanupWorker()

	// 3. Routing
	mux := http.NewServeMux()
	mux.HandleFunc("/api/check-google", CheckGoogleHandler)
	mux.HandleFunc("/api/register", RegisterHandler)
	mux.HandleFunc("/api/verify-otp", VerifyOTPHandler)
	mux.HandleFunc("/api/check-email", CheckEmailHandler)
	mux.HandleFunc("/api/login", LoginHandler)
	mux.HandleFunc("/api/update-profile", UpdateProfileHandler)
	mux.HandleFunc("/api/change-password", ChangePasswordHandler)
	mux.HandleFunc("/api/upload", UploadHandler)
	mux.HandleFunc("/api/page-items", GetPageItemsHandler)
	mux.HandleFunc("/api/page-items/add", AddPageItemHandler)
	mux.HandleFunc("/api/page-items/reorder", ReorderHandler)
	mux.HandleFunc("/api/page-items/update", UpdatePageItemHandler)
	mux.HandleFunc("/api/page-items/delete", DeletePageItemHandler)
	mux.HandleFunc("/api/public/page", GetPublicPageHandler)
	mux.HandleFunc("/api/public/track-view", TrackViewHandler)
	mux.HandleFunc("/api/public/track-click", TrackClickHandler)
	mux.HandleFunc("/api/stats/chart", GetChartDataHandler)
	mux.HandleFunc("/api/stats/daily", GetDailyStatsHandler)

	// 4. CORS
	c := cors.New(cors.Options{
		AllowedOrigins: []string{"*"},
		AllowedMethods: []string{"GET", "POST", "OPTIONS"},
		AllowedHeaders: []string{"Content-Type", "Authorization"},
	})

	// 5. Run Server
	port := ":8080"
	fmt.Printf("Server running on port %s (Butuh SUDO)\n", port)
	log.Fatal(http.ListenAndServe(port, c.Handler(mux)))
}

// --- INIT R2 ---
func initR2() {
	r2Resolver := aws.EndpointResolverWithOptionsFunc(func(service, region string, options ...interface{}) (aws.Endpoint, error) {
		return aws.Endpoint{
			URL: fmt.Sprintf("https://%s.r2.cloudflarestorage.com", R2AccountId),
		}, nil
	})

	cfg, err := config.LoadDefaultConfig(context.TODO(),
		config.WithEndpointResolverWithOptions(r2Resolver),
		config.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(R2AccessKeyId, R2SecretAccessKey, "")),
		config.WithRegion("auto"),
	)
	if err != nil {
		log.Fatal("Gagal load config R2:", err)
	}

	s3Client = s3.NewFromConfig(cfg)
	fmt.Println("R2 Storage Ready!")
}

// --- HELPERS ---
func jsonError(w http.ResponseWriter, message string, code int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(map[string]string{"message": message})
}

func generateRandomOTP(length int) (string, error) {
	const otpChars = "0123456789"
	buffer := make([]byte, length)
	_, err := rand.Read(buffer)
	if err != nil {
		return "", err
	}
	otpCharsLength := big.NewInt(int64(len(otpChars)))
	for i := 0; i < length; i++ {
		index, _ := rand.Int(rand.Reader, otpCharsLength)
		buffer[i] = otpChars[index.Int64()]
	}
	return string(buffer), nil
}

// --- FUNGSI KIRIM EMAIL OTP (VIA BREVO API - PASTI TEMBUS) ---
func sendEmailOTP(toEmail string, otpCode string) error {
	// ⚠️ GANTI DENGAN API KEY BREVO ANDA
	apiKey := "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" // <--- PASTE API KEY PANJANG DI SINI

	// ⚠️ GANTI DENGAN EMAIL & NAMA PENGIRIM YANG TERDAFTAR DI BREVO
	senderName := "Linkqu"
	senderEmail := "noreply.linkqu@gmail.com"

	// URL API Brevo
	apiURL := "https://api.brevo.com/v3/smtp/email"

	htmlTemplate := `
	<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
	<html xmlns="http://www.w3.org/1999/xhtml">
	<head>
	<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
	<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
	<meta name="x-apple-disable-message-reformatting" />
	<title>LinkQu Verification Code</title>
	<style type="text/css">
	body, table, td, a { -webkit-text-size-adjust: 100%%; -ms-text-size-adjust: 100%%; }
	table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
	img { -ms-interpolation-mode: bicubic; }
	body { margin: 0; padding: 0; width: 100%% !important; height: 100%% !important; background-color: #f4f4f5; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; }
	@media screen and (max-width: 600px) {
	.email-container { width: 100%% !important; margin: auto !important; }
	.fluid { width: 100%% !important; height: auto !important; }
	.padding-container { padding-left: 20px !important; padding-right: 20px !important; }
	.otp-text { font-size: 32px !important; letter-spacing: 6px !important; }
}
</style>
</head>
<body width="100%%" style="margin: 0; padding: 0 !important; mso-line-height-rule: exactly; background-color: #f4f4f5;">
<center style="width: 100%%; background-color: #f4f4f5;">
<table border="0" cellpadding="0" cellspacing="0" width="100%%" style="max-width: 600px;">
<tr><td height="40" style="font-size: 40px; line-height: 40px;">&nbsp;</td></tr>
</table>
<table align="center" role="presentation" cellspacing="0" cellpadding="0" border="0" width="600" style="margin: 0 auto; max-width: 600px;" class="email-container">
<tr>
<td style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
<table border="0" cellpadding="0" cellspacing="0" width="100%%">
<tr>
<td align="center" style="padding: 40px 40px 20px 40px;">
<span style="display: inline-block; width: 10px; height: 10px; background-color: #667eea; border-radius: 50%%; margin-right: 8px; vertical-align: middle;"></span>
<span style="font-size: 20px; font-weight: bold; color: #1a1a1a; letter-spacing: -0.5px; vertical-align: middle;">LinkQu</span>
</td>
</tr>
</table>
<table border="0" cellpadding="0" cellspacing="0" width="100%%">
<tr>
<td class="padding-container" style="padding: 0 40px 40px 40px; text-align: center;">
<h1 style="margin: 0 0 10px 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 24px; line-height: 30px; color: #1a1a1a; font-weight: 700;">Verifikasi Identitas</h1>
<p style="margin: 0 0 30px 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 15px; line-height: 24px; color: #52525b;">Gunakan kode berikut untuk menyelesaikan proses masuk Anda.</p>
<table width="100%%" border="0" cellspacing="0" cellpadding="0">
<tr>
<td align="center">
<table border="0" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; margin: 0 auto;">
<tr>
<td align="center" style="padding: 24px 40px;">
<span class="otp-text" style="font-family: 'Courier New', Courier, monospace; font-size: 42px; line-height: 42px; font-weight: 700; color: #667eea; letter-spacing: 12px; display: block; text-align: center;">%s</span>
</td>
</tr>
</table>
</td>
</tr>
</table>
<p style="margin: 30px 0 0 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 13px; line-height: 20px; color: #71717a;">Kode ini akan kedaluwarsa dalam <strong>5 menit</strong>.<br>Jika Anda tidak meminta kode ini, abaikan pesan ini.</p>
</td>
</tr>
</table>
<table border="0" cellpadding="0" cellspacing="0" width="100%%" style="border-top: 1px solid #f0f0f0;">
<tr>
<td class="padding-container" style="padding: 20px 40px; background-color: #fafafa; text-align: center;">
<p style="margin: 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 12px; line-height: 18px; color: #999999;"><strong>Penting:</strong> Demi keamanan akun Anda, jangan pernah membagikan kode OTP ini kepada siapa pun.</p>
</td>
</tr>
</table>
</td>
</tr>
</table>
<table border="0" cellpadding="0" cellspacing="0" width="100%%" style="max-width: 600px;">
<tr><td height="40" style="font-size: 40px; line-height: 40px;">&nbsp;</td></tr>
</table>
</center>
</body>
</html>
`

	finalHTML := fmt.Sprintf(htmlTemplate, otpCode)

	// Payload JSON
	payload := map[string]interface{}{
		"sender": map[string]string{
			"name":  senderName,
			"email": senderEmail,
		},
		"to": []map[string]string{
			{
				"email": toEmail,
				"name":  "User",
			},
		},
		"subject":     "Kode Verifikasi Linkqu",
		"htmlContent": finalHTML,
	}

	jsonValue, _ := json.Marshal(payload)

	// Buat Request HTTP POST
	req, err := http.NewRequest("POST", apiURL, bytes.NewBuffer(jsonValue))
	if err != nil {
		return err
	}

	// Set Headers
	req.Header.Set("accept", "application/json")
	req.Header.Set("api-key", apiKey)
	req.Header.Set("content-type", "application/json")

	// Kirim Request
	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	// Cek Response
	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		return nil // Sukses
	}

	return fmt.Errorf("gagal kirim email, status: %d", resp.StatusCode)
}

// --- HANDLERS ---

// 1. UPLOAD HANDLER
func UploadHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 2<<20)
	if err := r.ParseMultipartForm(2 << 20); err != nil {
		jsonError(w, "File terlalu besar (Maksimal 2MB)", 400)
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		jsonError(w, "Gagal membaca file", 400)
		return
	}
	defer file.Close()
	ext := filepath.Ext(header.Filename)
	filename := fmt.Sprintf("%d%s", time.Now().Unix(), ext)
	objectKey := "profiles/" + filename
	_, err = s3Client.PutObject(context.TODO(), &s3.PutObjectInput{
		Bucket:      aws.String(R2BucketName),
		Key:         aws.String(objectKey),
		Body:        file,
		ContentType: aws.String(header.Header.Get("Content-Type")),
	})
	if err != nil {
		log.Println("R2 Upload Error:", err)
		jsonError(w, "Gagal upload ke storage", 500)
		return
	}
	publicURL := fmt.Sprintf("%s/%s", R2PublicUrl, objectKey)
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"url": publicURL})
}

// 2. UPDATE PROFILE
func UpdateProfileHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req UpdateProfileRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}
	var existingEmail string
	err := db.QueryRow("SELECT email FROM users WHERE username=$1 AND email!=$2", req.Username, req.Email).Scan(&existingEmail)
	if err == nil {
		jsonError(w, "Username sudah digunakan user lain", 409)
		return
	}
	query := `UPDATE users SET name=$1, username=$2, address=$3, photo_url=$4, updated_at=NOW() WHERE email=$5 RETURNING id, name, username, email, photo_url, address`
	var user UserData
	err = db.QueryRow(query, req.Name, req.Username, req.Address, req.PhotoURL, req.Email).Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.PhotoURL, &user.Address)
	if err != nil {
		log.Println("DB Update Error:", err)
		jsonError(w, "Gagal mengupdate profil", 500)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"message": "Update Berhasil", "user": user})
}

// 3. CHECK EMAIL
func CheckEmailHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req CheckEmailRequest
	json.NewDecoder(r.Body).Decode(&req)
	var user UserData
	err := db.QueryRow(`SELECT id, name, username, email, photo_url, address, profile_views FROM users WHERE email=$1 AND is_active=TRUE`, req.Email).Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.PhotoURL, &user.Address, &user.ProfileViews)
	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{"exists": false})
		return
	}
	err = db.QueryRow(`SELECT COALESCE(SUM(clicks), 0) FROM daily_stats WHERE user_id=$1`, user.ID).Scan(&user.TotalHistoricalClicks)
	if err != nil {
		user.TotalHistoricalClicks = 0
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"exists": true, "user": user})
}

// CHECK GOOGLE ID (untuk NextAuth callback)
func CheckGoogleHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}

	var req CheckGoogleRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}

	var user UserData
	err := db.QueryRow(`SELECT id, name, username, email, photo_url, address FROM users WHERE google_id=$1 AND is_active=TRUE`, req.GoogleID).
		Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.PhotoURL, &user.Address)

	if err == sql.ErrNoRows {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{"exists": false})
		return
	}

	if err != nil {
		log.Println("Error checking Google ID:", err)
		jsonError(w, "Database error", 500)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"exists": true,
		"user":   user,
	})
}

// 4. CHANGE PASSWORD
func ChangePasswordHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req ChangePasswordRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}
	var dbPassword string
	err := db.QueryRow("SELECT password FROM users WHERE email=$1", req.Email).Scan(&dbPassword)
	if err != nil {
		jsonError(w, "User tidak ditemukan", 404)
		return
	}
	if dbPassword == "" {
		jsonError(w, "Akun Google tidak bisa ganti password lewat sini.", 400)
		return
	}
	err = bcrypt.CompareHashAndPassword([]byte(dbPassword), []byte(req.OldPassword))
	if err != nil {
		jsonError(w, "Password lama salah", 401)
		return
	}
	newBytes, _ := bcrypt.GenerateFromPassword([]byte(req.NewPassword), 12)
	newHashedPwd := string(newBytes)
	_, err = db.Exec("UPDATE users SET password=$1 WHERE email=$2", newHashedPwd, req.Email)
	if err != nil {
		jsonError(w, "Gagal mengupdate password", 500)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Password berhasil diubah"})
}

// 5. REGISTER (UPDATED: SEND EMAIL OTP)
// 5. REGISTER HANDLER (REVISI: Dengan Pengecekan Email Aktif)
func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}

	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}

	// --- [BARU] 1. SECURITY CHECK: Cek apakah email sudah aktif? ---
	var existingUser struct {
		ID       int
		IsActive bool
		GoogleID sql.NullString
	}
	// Cek status email di DB
	err := db.QueryRow("SELECT id, is_active, google_id FROM users WHERE email=$1", req.Email).Scan(&existingUser.ID, &existingUser.IsActive, &existingUser.GoogleID)

	// Jika tidak error (berarti email ketemu di DB)
	if err == nil {
		// Jika user SUDAH AKTIF, kita harus hati-hati
		if existingUser.IsActive {

			// KASUS A: REGISTER MANUAL (req.GoogleID kosong)
			// Kita WAJIB MENOLAK agar data user lama tidak tertimpa
			if req.GoogleID == "" {
				if existingUser.GoogleID.Valid && existingUser.GoogleID.String != "" {
					jsonError(w, "Email ini sudah terhubung dengan Google. Silakan login via Google.", 409)
				} else {
					jsonError(w, "Email ini sudah terdaftar. Silakan login.", 409)
				}
				return // Stop proses di sini
			}

			// KASUS B: REGISTER VIA GOOGLE (req.GoogleID ada)
			// Ini biasanya terjadi jika user manual ingin "Link Account" ke Google.
			// Di sini kita perbolehkan lanjut ke bawah (UPSERT) karena dianggap user pemilik akun melakukan upgrade login.
		}

		// Jika IsActive = FALSE, kita biarkan lanjut ke bawah (anggap daftar ulang/koreksi data)
	}
	// -------------------------------------------------------------

	// 2. Validasi Username Unik (Tetap Sama)
	// Pastikan username tidak dipakai orang lain (selain diri sendiri jika update)
	var conflictEmail string
	err = db.QueryRow("SELECT email FROM users WHERE username=$1 AND email!=$2", req.Username, req.Email).Scan(&conflictEmail)
	if err == nil {
		jsonError(w, "Username sudah digunakan", 409)
		return
	}

	// 3. Setup Variabel (Tetap Sama)
	isActive := false
	hashedPwd := ""
	var googleIDParam interface{} // interface{} agar bisa handle NULL di SQL

	// LOGIKA GOOGLE AUTH
	if req.GoogleID != "" && req.GoogleID != "google-auth-id" {
		googleIDParam = req.GoogleID
		isActive = true
	} else if req.GoogleID == "google-auth-id" {
		// Fallback ID unik sementara jika dari frontend cuma kirim flag
		googleIDParam = "g-auth-" + req.Email
		isActive = true
	} else {
		// REGISTER MANUAL
		googleIDParam = nil
		if req.Password == "" {
			jsonError(w, "Password wajib diisi untuk pendaftaran manual", 400)
			return
		}
		bytes, _ := bcrypt.GenerateFromPassword([]byte(req.Password), 12)
		hashedPwd = string(bytes)
	}

	// 4. Query UPSERT (Tetap Sama)
	// Sekarang query ini aman dijalankan karena sudah difilter di Step 1
	query := `
	INSERT INTO users (name, username, email, password, address, google_id, photo_url, is_active)
	VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	ON CONFLICT (email) DO UPDATE
	SET name=$1, username=$2, password=$4, address=$5, google_id=$6, photo_url=$7, is_active=$8, updated_at=NOW()
	RETURNING id, name, username, email, photo_url, address`

	var user UserData
	err = db.QueryRow(query, req.Name, req.Username, req.Email, hashedPwd, req.Address, googleIDParam, req.PhotoURL, isActive).
	Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.PhotoURL, &user.Address)

	if err != nil {
		log.Println("DB Upsert Error:", err)
		jsonError(w, "Gagal registrasi (Terjadi kesalahan database)", 500)
		return
	}

	// --- CABANG ALUR RESPONSE (Tetap Sama) ---

	// KASUS: REGISTER VIA GOOGLE (Langsung Sukses)
	if isActive {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"needOtp": false,
			"user":    user,
		})
		return
	}

	// KASUS: REGISTER MANUAL (Kirim OTP)
	otpCode, _ := generateRandomOTP(6)

	// Simpan OTP
	_, err = db.Exec(`
	INSERT INTO otp_codes (email, code, expires_at) VALUES ($1, $2, NOW() + INTERVAL '5 minutes')
	ON CONFLICT (email) DO UPDATE SET code=$2, expires_at=NOW() + INTERVAL '5 minutes'
	`, req.Email, otpCode)

	if err != nil {
		jsonError(w, "Gagal generate OTP", 500)
		return
	}

	// Kirim Email
	go func() {
		err := sendEmailOTP(req.Email, otpCode)
		if err != nil {
			log.Println("❌ Gagal kirim email OTP ke:", req.Email, "| Error:", err)
		} else {
			log.Println("✅ Email OTP terkirim ke:", req.Email)
		}
	}()

	fmt.Printf("\n📧 [LOG VPS] To: %s | Code: %s\n\n", req.Email, otpCode)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"needOtp": true,
		"message": "OTP terkirim ke email Anda",
	})
}

// 6. VERIFY OTP
func VerifyOTPHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req VerifyOTPRequest
	json.NewDecoder(r.Body).Decode(&req)
	var validEmail string
	err := db.QueryRow("SELECT email FROM otp_codes WHERE email=$1 AND code=$2 AND expires_at > NOW()", req.Email, req.OTP).Scan(&validEmail)
	if err != nil {
		jsonError(w, "Kode OTP Salah/Kadaluarsa", 401)
		return
	}
	_, err = db.Exec("UPDATE users SET is_active=TRUE WHERE email=$1", req.Email)
	if err != nil {
		jsonError(w, "Gagal aktivasi user", 500)
		return
	}
	db.Exec("DELETE FROM otp_codes WHERE email=$1", req.Email)
	var user UserData
	db.QueryRow("SELECT id, name, username, email, photo_url, address FROM users WHERE email=$1", req.Email).Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.PhotoURL, &user.Address)
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"message": "Sukses", "user": user})
}

// 7. LOGIN
func LoginHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req LoginRequest
	json.NewDecoder(r.Body).Decode(&req)
	var user UserData
	var dbPassword string
	err := db.QueryRow(`SELECT id, name, username, email, password, photo_url, address FROM users WHERE (email=$1 OR username=$1) AND is_active=TRUE`, req.Identifier).Scan(&user.ID, &user.Name, &user.Username, &user.Email, &dbPassword, &user.PhotoURL, &user.Address)
	if err != nil {
		jsonError(w, "User tidak ditemukan/belum aktif", 401)
		return
	}
	if dbPassword == "" {
		jsonError(w, "Silakan login via Google", 400)
		return
	}
	err = bcrypt.CompareHashAndPassword([]byte(dbPassword), []byte(req.Password))
	if err != nil {
		jsonError(w, "Password salah", 401)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"message": "Login Berhasil", "user": user})
}

func GetPageItemsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req GetItemsRequest
	json.NewDecoder(r.Body).Decode(&req)
	var userID int
	err := db.QueryRow("SELECT id FROM users WHERE email=$1", req.Email).Scan(&userID)
	if err != nil {
		jsonError(w, "User tidak ditemukan", 404)
		return
	}
	rows, err := db.Query(`SELECT id, type, title, url, thumbnail_url, sort_order, click_count FROM page_items WHERE user_id=$1 ORDER BY sort_order ASC`, userID)
	if err != nil {
		jsonError(w, "Gagal ambil data", 500)
		return
	}
	defer rows.Close()
	var items []PageItem
	for rows.Next() {
		var item PageItem
		item.UserID = userID
		if err := rows.Scan(&item.ID, &item.Type, &item.Title, &item.Url, &item.ThumbnailUrl, &item.SortOrder, &item.ClickCount); err != nil {
			log.Println("Scan Error:", err)
			continue
		}
		items = append(items, item)
	}
	w.Header().Set("Content-Type", "application/json")
	if items == nil {
		items = []PageItem{}
	}
	json.NewEncoder(w).Encode(items)
}

func AddPageItemHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req AddItemRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}
	var userID int
	err := db.QueryRow("SELECT id FROM users WHERE email=$1", req.Email).Scan(&userID)
	if err != nil {
		jsonError(w, "User tidak ditemukan", 404)
		return
	}
	var lastOrder int
	_ = db.QueryRow("SELECT COALESCE(MAX(sort_order), 0) FROM page_items WHERE user_id=$1", userID).Scan(&lastOrder)
	newOrder := lastOrder + 1
	urlParam := sql.NullString{String: req.Url, Valid: req.Url != ""}
	thumbParam := sql.NullString{String: req.ThumbnailUrl, Valid: req.ThumbnailUrl != ""}
	var newItem PageItem
	err = db.QueryRow(`INSERT INTO page_items (user_id, type, title, url, thumbnail_url, sort_order) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, type, title, sort_order`, userID, req.Type, req.Title, urlParam, thumbParam, newOrder).Scan(&newItem.ID, &newItem.Type, &newItem.Title, &newItem.SortOrder)
	if err != nil {
		log.Println(err)
		jsonError(w, "Gagal menambah item", 500)
		return
	}
	newItem.UserID = userID
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(newItem)
}

func ReorderHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req ReorderRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}
	var userID int
	err := db.QueryRow("SELECT id FROM users WHERE email=$1", req.Email).Scan(&userID)
	if err != nil {
		jsonError(w, "User tidak ditemukan", 404)
		return
	}
	tx, err := db.Begin()
	if err != nil {
		jsonError(w, "DB Error", 500)
		return
	}
	for index, itemID := range req.Items {
		_, err := tx.Exec("UPDATE page_items SET sort_order=$1 WHERE id=$2 AND user_id=$3", index, itemID, userID)
		if err != nil {
			tx.Rollback()
			jsonError(w, "Gagal reorder", 500)
			return
		}
	}
	tx.Commit()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Urutan tersimpan"})
}

func UpdatePageItemHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req UpdateItemRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}
	_, err := db.Exec(`UPDATE page_items SET title=$1, url=$2, thumbnail_url=$3 WHERE id=$4 AND user_id=$5`, req.Title, req.Url, req.ThumbnailUrl, req.ID, req.UserID)
	if err != nil {
		log.Println("Update Error:", err)
		jsonError(w, "Gagal update item", 500)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Item berhasil diupdate"})
}

func DeletePageItemHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req DeleteItemRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}
	var userID int
	err := db.QueryRow("SELECT id FROM users WHERE email=$1", req.Email).Scan(&userID)
	if err != nil {
		jsonError(w, "User tidak ditemukan", 404)
		return
	}
	_, err = db.Exec("DELETE FROM page_items WHERE id=$1 AND user_id=$2", req.ID, userID)
	if err != nil {
		jsonError(w, "Gagal menghapus item", 500)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Item dihapus"})
}

func GetPublicPageHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req PublicPageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "Invalid JSON", 400)
		return
	}
	var user UserData
	err := db.QueryRow(`SELECT id, name, username, email, photo_url, address FROM users WHERE username=$1 AND is_active=TRUE`, req.Username).Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.PhotoURL, &user.Address)
	if err != nil {
		jsonError(w, "User tidak ditemukan", 404)
		return
	}
	rows, err := db.Query(`SELECT id, type, title, url, thumbnail_url, sort_order FROM page_items WHERE user_id=$1 ORDER BY sort_order ASC`, user.ID)
	if err != nil {
		jsonError(w, "Database error", 500)
		return
	}
	defer rows.Close()
	var items []PageItem
	for rows.Next() {
		var item PageItem
		item.UserID = user.ID
		if err := rows.Scan(&item.ID, &item.Type, &item.Title, &item.Url, &item.ThumbnailUrl, &item.SortOrder); err != nil {
			continue
		}
		items = append(items, item)
	}
	if items == nil {
		items = []PageItem{}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(PublicPageResponse{User: user, Items: items})
}

func TrackViewHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req TrackViewRequest
	json.NewDecoder(r.Body).Decode(&req)
	_, err := db.Exec("UPDATE users SET profile_views = profile_views + 1 WHERE username=$1", req.Username)
	if err != nil {
		w.WriteHeader(http.StatusOK)
		return
	}
	var userID int
	err = db.QueryRow("SELECT id FROM users WHERE username=$1", req.Username).Scan(&userID)
	if err == nil {
		_, err = db.Exec(`INSERT INTO daily_stats (user_id, date, views, clicks) VALUES ($1, (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE, 1, 0) ON CONFLICT (user_id, date) DO UPDATE SET views = daily_stats.views + 1`, userID)
		if err != nil {
			log.Println("Daily View Error:", err)
		}
	}
	w.WriteHeader(http.StatusOK)
}

func TrackClickHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req TrackClickRequest
	json.NewDecoder(r.Body).Decode(&req)
	_, err := db.Exec("UPDATE page_items SET click_count = click_count + 1 WHERE id=$1", req.ItemID)
	if err != nil {
		return
	}
	var userID int
	err = db.QueryRow("SELECT user_id FROM page_items WHERE id=$1", req.ItemID).Scan(&userID)
	if err == nil {
		_, err = db.Exec(`INSERT INTO daily_stats (user_id, date, views, clicks) VALUES ($1, (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE, 0, 1) ON CONFLICT (user_id, date) DO UPDATE SET clicks = daily_stats.clicks + 1`, userID)
		if err != nil {
			log.Println("Daily Click Error:", err)
		}
	}
	w.WriteHeader(http.StatusOK)
}

func GetChartDataHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req CheckEmailRequest
	json.NewDecoder(r.Body).Decode(&req)
	var userID int
	err := db.QueryRow("SELECT id FROM users WHERE email=$1", req.Email).Scan(&userID)
	if err != nil {
		jsonError(w, "User not found", 404)
		return
	}
	rows, err := db.Query(`SELECT to_char(date, 'YYYY-MM-DD'), views, clicks FROM daily_stats WHERE user_id=$1 ORDER BY date ASC LIMIT 30`, userID)
	if err != nil {
		jsonError(w, "DB Error", 500)
		return
	}
	defer rows.Close()
	var stats []DailyStat
	for rows.Next() {
		var s DailyStat
		if err := rows.Scan(&s.Date, &s.Views, &s.Clicks); err == nil {
			stats = append(stats, s)
		}
	}
	w.Header().Set("Content-Type", "application/json")
	if stats == nil {
		stats = []DailyStat{}
	}
	json.NewEncoder(w).Encode(stats)
}

func GetDailyStatsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		jsonError(w, "Method not allowed", 405)
		return
	}
	var req GetStatsRequest
	json.NewDecoder(r.Body).Decode(&req)
	var userID int
	err := db.QueryRow("SELECT id FROM users WHERE email=$1", req.Email).Scan(&userID)
	if err != nil {
		jsonError(w, "User not found", 404)
		return
	}
	var views, clicks int
	err = db.QueryRow(`SELECT COALESCE(views, 0), COALESCE(clicks, 0) FROM daily_stats WHERE user_id=$1 AND date=$2`, userID, req.Date).Scan(&views, &clicks)
	if err != nil {
		views = 0
		clicks = 0
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"views": views, "clicks": clicks})
}

func startCleanupWorker() {
	// Jalankan loop selamanya di background
	go func() {
		for {
			// 1. Tunggu setiap 30 Menit
			time.Sleep(30 * time.Minute)

			log.Println("🧹 [CLEANUP] Memulai pembersihan akun tidak aktif...")

			// 2. Hapus user yang tidak aktif & sudah dibuat > 30 menit lalu
			// Kita juga hapus OTP code terkait (jika ada relasi) - tapi di sini kita hapus user-nya saja
			// Asumsi: Jika user dihapus, data OTP di tabel otp_codes akan expire sendiri atau bisa dibersihkan juga.

			res, err := db.Exec(`
			DELETE FROM users
			WHERE is_active = FALSE
			AND created_at < NOW() - INTERVAL '30 minutes'
			`)

			if err != nil {
				log.Println("❌ [CLEANUP ERROR]", err)
				continue
			}

			count, _ := res.RowsAffected()
			if count > 0 {
				log.Printf("✅ [CLEANUP SUCCESS] Berhasil menghapus %d akun hantu (unverified).\n", count)
			} else {
				log.Println("💤 [CLEANUP] Tidak ada akun hantu yang perlu dihapus.")
			}
		}
	}()
}
