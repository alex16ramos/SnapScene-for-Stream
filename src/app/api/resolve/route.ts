import { NextRequest, NextResponse } from "next/server";
import { parseGiphyUrl, extractMediaName } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawUrl = body.url ? String(body.url).trim() : "";

    if (!rawUrl) {
      return NextResponse.json(
        { success: false, message: "URL requerida" },
        { status: 400 }
      );
    }

    // 1. Giphy normalization
    if (rawUrl.includes("giphy.com")) {
      const directGif = parseGiphyUrl(rawUrl);
      const name = extractMediaName(rawUrl, "GIF Animado");
      return NextResponse.json({
        success: true,
        url: directGif,
        name,
        type: "image",
      });
    }

    // 2. MyInstants normalization
    if (rawUrl.includes("myinstants.com")) {
      // Direct MP3 link
      if (rawUrl.endsWith(".mp3")) {
        return NextResponse.json({
          success: true,
          url: rawUrl,
          name: extractMediaName(rawUrl, "Efecto de Sonido"),
          type: "audio",
        });
      }

      // MyInstants instant page link (e.g. /en/instant/slug/ or /instant/slug/)
      try {
        const response = await fetch(rawUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          },
          next: { revalidate: 3600 },
        });

        if (response.ok) {
          const html = await response.text();
          const match = html.match(/\/media\/sounds\/[^"']+\.mp3/);
          if (match && match[0]) {
            const mp3Url = `https://www.myinstants.com${match[0]}`;
            // Extract clean title from html <title>
            const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
            let cleanName = "Efecto MyInstants";
            if (titleMatch && titleMatch[1]) {
              cleanName = titleMatch[1]
                .replace(/\s*-\s*Sound\s*Button.*/i, "")
                .replace(/\s*-\s*Myinstants.*/i, "")
                .trim();
            }
            if (!cleanName || cleanName.length < 2) {
              cleanName = extractMediaName(mp3Url, "Efecto MyInstants");
            }

            return NextResponse.json({
              success: true,
              url: mp3Url,
              name: cleanName,
              type: "audio",
            });
          }
        }
      } catch (fetchErr) {
        // Fallback to original url
      }
    }

    // Default fallback
    return NextResponse.json({
      success: true,
      url: rawUrl,
      name: extractMediaName(rawUrl, "Elemento"),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error al procesar URL";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
