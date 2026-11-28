-- EVO Café public config (optional seed; run only for the EVO deployment, after the migrations). Merges over the existing config, keeps everything else.
insert into public.app_settings (key, value) values ('config', $json$
{
  "brand": { "name": "EVO Café", "logo_url": "/brands/evo/logo.svg" },
  "cover_url": "/brands/evo/cover.jpg",
  "currency": "جنيه",
  "locale": "ar-EG",
  "theme": { "primary": "#22d3ee", "bg": "#080c15", "surface": "#121a2c", "text": "#eaf0ff" },
  "contact": {
    "address": "شارع الحرية، ميت غمر",
    "hours": "مواعيد العمل: من 10 صباحًا حتى 6 صباحًا",
    "hoursEn": "Hours: 10 AM to 6 AM",
    "phone": "",
    "whatsapp": "201008533066",
    "map": "https://maps.app.goo.gl/HLfUkRuWxDjgtP89A?g_st=ic",
    "instagram": "https://www.instagram.com/evocafe.eg",
    "facebook": "https://www.facebook.com/share/1LDgPMcBEs/",
    "tiktok": "",
    "autoOrder": true,
    "tagline": "Café & Drinks · 2026",
    "footer": "جميع الحقوق محفوظة · © Eng. Metwally Mohamed",
    "qr": "/brands/evo/qr-menu.svg"
  }
}
$json$::jsonb)
on conflict (key) do update set value = public.app_settings.value || excluded.value, updated_at = now();
