# TarjiDoc Netlify

Netlifyga deploy qilish uchun tayyor versiya.

## Kerakli environment variable

Netlify dashboard ichida quyidagini qo'shing:

```text
GROQ_API_KEY=gsk_...
```

Ixtiyoriy:

```text
GROQ_MODEL=openai/gpt-oss-20b
GROQ_REASONING_EFFORT=medium
```

## Deploy

1. Shu `tarjidoc-netlify` papkasini GitHub repositoryga yuklang yoki Netlify Drop orqali joylang.
2. Netlify `Site configuration -> Environment variables` bo'limida `GROQ_API_KEY` qo'shing.
3. Deploy qiling.

Frontend API kalit so'ramaydi. Barcha Groq chaqiruvlari `/.netlify/functions/translate` backend function orqali ishlaydi.
