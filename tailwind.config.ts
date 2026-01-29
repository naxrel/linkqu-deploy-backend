import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./public/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Kita definisikan palet warna "LinkQu" di sini
        brand: {
          dark: "#435370", // Biru tua keabuan (sesuai tombol 'Buat Akun' & 'Masuk' di Login)
          blue: "#409eff", // Biru langit cerah (sesuai tombol 'Masuk' di Onboarding)
          muted: "#8c8c8c", // Abu-abu untuk teks deskripsi
          text: "#2d3748",  // Hitam soft untuk judul
        },
      },
      // Opsional: Menambahkan font family jika nanti diperlukan
      fontFamily: {
        sans: ['var(--font-geist-sans)'],
      },
    },
  },
  plugins: [],
};
export default config;