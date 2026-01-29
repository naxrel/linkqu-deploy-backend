import NextAuth, { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

// 🔥 KUNCI PERBAIKAN: Gunakan jalur internal (Localhost)
// Agar komunikasi antar Server Next.js -> Server Go tidak gagal.
const BACKEND_INTERNAL_URL = "http://127.0.0.1:8080";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      // Izinkan jika email Google sama dengan email yang pernah didaftarkan manual
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: true, // Nyalakan debug untuk monitoring di 'pm2 logs'

  callbacks: {
    // 1. SIGN IN: CEK STATUS USER KE BACKEND
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        try {
          console.log(`🔍 [NextAuth] Checking Google User: ${user.email}`);

          // PANGGIL BACKEND PAKAI LOCALHOST (Jalur Belakang)
          const res = await fetch(`${BACKEND_INTERNAL_URL}/api/check-google`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ google_id: account.providerAccountId }),
          });

          // Cek jika backend mati/error
          if (!res.ok) {
            console.error(`❌ [NextAuth] Backend Error: ${res.statusText}`);
            // Fallback: Biarkan masuk dashboard (opsional) atau return false untuk blokir.
            // Disini kita return true agar user tidak frustasi, tapi data mungkin kosong.
            return true;
          }

          const data = await res.json();
          console.log("📄 [NextAuth] Backend Response:", data);

          // SKENARIO A: USER BARU (Belum ada di DB) -> Redirect ke Register
          if (!data.exists) {
            console.log("🚀 [NextAuth] New User detected! Redirecting to /register...");

            const params = new URLSearchParams({
              google_id: account.providerAccountId,
              email: user.email || "",
              name: user.name || "",
              photo: user.image || "",
            });

            // Return URL string akan memicu redirect otomatis di NextAuth
            return `/register?${params.toString()}`;
          }

          // SKENARIO B: USER LAMA (Sudah ada) -> Lanjut Login (return true)
          console.log("✅ [NextAuth] User exists. Allowing login.");
          return true;

        } catch (error) {
          console.error("❌ [NextAuth] CRITICAL ERROR checking user:", error);
          return true; // Fail-open (izinkan masuk jika error sistem)
        }
      }
      return true;
    },

    // 2. JWT: Simpan data Google ke Token
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.picture = user.image;
        token.provider = account?.provider;
      }
      return token;
    },

    // 3. SESSION: Teruskan data ke Frontend
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).provider = token.provider;
      }
      return session;
    }
  },
  pages: {
    signIn: "/login",
    error: "/login",
  }
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
