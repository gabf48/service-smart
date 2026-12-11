"use client";

import Link from "next/link";
import FooterCookieLink from "@/components/FooterCookieLink";

export default function Footer() {
  return (
    <footer className="bg-black border-t border-white/10 text-white mt-16">
      <div className="mx-auto max-w-6xl px-4 py-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        
        {/* Brand — nu este heading: același text apare ca logo și în titlul
            paginii; heading-urile de secțiune din footer (h4) rămân unice. */}
        <div>
          <p className="text-lg font-semibold mb-3">Service Smart</p>
          <p className="text-white/70">
            Reparații laptop & PC în Cluj. Rapid, corect și fără complicații.
          </p>
        </div>

        {/* Contact */}
        <div>
          <h4 className="font-semibold mb-3">Contact</h4>
          <ul className="space-y-2 text-white/80">
            <li>
              📞 <a href="tel:+40757180250" className="hover:text-white transition">
                +40 757 180 250
              </a>
            </li>
            <li>
              💬 <a href="https://wa.me/40757180250" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
                WhatsApp
              </a>
            </li>
            <li>
              ✉️ <a href="mailto:contact@service-smart.ro" className="hover:text-white transition">
                contact@service-smart.ro
              </a>
            </li>
          </ul>
        </div>

        {/* Social */}
        <div>
          <h4 className="font-semibold mb-3">Social</h4>
          <ul className="space-y-2 text-white/80">
            <li>
              📘 <a href="https://www.facebook.com/service.smart.cluj" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
                Facebook
              </a>
            </li>
            <li>
              🎵 <a href="https://www.tiktok.com/@service_smart_cluj" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
                TikTok
              </a>
            </li>
            <li>
              📸 <a href="https://www.instagram.com/gabriel.service.it/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
                Instagram
              </a>
            </li>
            <li>
              💬 <a href="https://discord.gg/sphNsGvDg" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
                Discord
              </a>
            </li>
          </ul>
        </div>

        {/* Sitemap */}
        <div>
          <h4 className="font-semibold mb-3">Site</h4>
          <ul className="space-y-2 text-white/80">
            <li>
              <Link href="/home" className="hover:text-white transition">Acasă</Link>
            </li>
            <li>
              <Link href="/servicii" className="hover:text-white transition">Servicii</Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white transition">Contact</Link>
            </li>
            <li>
              <Link href="/reviews" className="hover:text-white transition">Recenzii</Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom */}
      <div className="border-t border-white/10 py-4">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-xs text-white/60">
          <span>© {new Date().getFullYear()} Service Smart. Toate drepturile rezervate.</span>
          <FooterCookieLink />
          <a href="/termeni-si-conditii" className="hover:text-white transition">Termeni & Condiții</a>
          <a href="/politica-confidentialitate" className="hover:text-white transition">Politica Confidențialității</a>
        </div>
      </div>
    </footer>
  );
}