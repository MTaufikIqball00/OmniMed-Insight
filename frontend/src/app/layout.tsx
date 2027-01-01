import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OmniMed Insight: AI medis yang menjelaskan alasannya",
  description:
    "Alat bantu belajar dan riset: AI menandai bagian gambar medis yang ia perhatikan dan memperkirakan risiko sepsis di ICU. Bukan alat diagnosis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('error', function(e) {
                if (e.filename && e.filename.indexOf('chrome-extension://') !== -1) {
                  e.stopImmediatePropagation();
                  e.preventDefault();
                }
              }, true);
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
