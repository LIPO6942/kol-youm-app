'use server';

import { getAdminFirestore } from '@/lib/firebase/admin';

const FALLBACK_BACKGROUNDS = [
  'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1557683316-973673baf926?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?w=600&auto=format&fit=crop',
];

async function fetchWikipediaFeaturedTrivia(excludeTitles: string[] = []) {
  try {
    // Choisir une date récente ou aléatoire de cette année pour varier les sujets
    const randomDaysAgo = Math.floor(Math.random() * 180);
    const targetDate = new Date(Date.now() - randomDaysAgo * 24 * 60 * 60 * 1000);
    const yyyy = targetDate.getFullYear();
    const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
    const dd = String(targetDate.getDate()).padStart(2, '0');

    const res = await fetch(`https://fr.wikipedia.org/api/rest_v1/feed/featured/${yyyy}/${mm}/${dd}`, {
      headers: { 'User-Agent': 'KolYoumApp/1.0' },
      cache: 'no-store'
    });

    if (!res.ok) return null;
    const data = await res.json();

    const candidates: Array<{
      title: string;
      content: string;
      category: string;
      sourceUrl: string;
      imageUrl?: string;
    }> = [];

    // 1. Article labellisé / Lumière sur (tfa)
    if (data.tfa && data.tfa.extract && data.tfa.extract.length > 80) {
      candidates.push({
        title: data.tfa.titles?.normalized || data.tfa.title || 'Savoir du jour',
        content: data.tfa.extract,
        category: 'Culture',
        sourceUrl: data.tfa.content_urls?.desktop?.page || '',
        imageUrl: data.tfa.thumbnail?.source,
      });
    }

    // 2. Éphémérides historiques (onthisday)
    if (Array.isArray(data.onthisday)) {
      for (const item of data.onthisday.slice(0, 12)) {
        if (item.text && item.pages && item.pages[0]) {
          const page = item.pages[0];
          const extract = page.extract || item.text;
          if (extract && extract.length > 60) {
            candidates.push({
              title: `${item.year ? item.year + ' : ' : ''}${page.titles?.normalized || page.title}`,
              content: item.text + (page.extract && page.extract !== item.text ? ` ${page.extract}` : ''),
              category: 'Histoire',
              sourceUrl: page.content_urls?.desktop?.page || '',
              imageUrl: page.thumbnail?.source,
            });
          }
        }
      }
    }

    // 3. Articles les plus lus intéressants (mostread)
    if (data.mostread && Array.isArray(data.mostread.articles)) {
      for (const art of data.mostread.articles.slice(0, 15)) {
        if (art.extract && art.extract.length > 100 && !art.title.includes('Spécial:') && !art.title.includes('Wikipédia:')) {
          candidates.push({
            title: art.titles?.normalized || art.title,
            content: art.extract,
            category: 'Culture',
            sourceUrl: art.content_urls?.desktop?.page || '',
            imageUrl: art.thumbnail?.source,
          });
        }
      }
    }

    const excludeLower = new Set(excludeTitles.map(t => t.toLowerCase()));
    const fresh = candidates.filter(c => !excludeLower.has(c.title.toLowerCase()));
    const pool = fresh.length > 0 ? fresh : candidates;

    if (pool.length === 0) return null;
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    return {
      title: chosen.title,
      content: chosen.content.slice(0, 420) + (chosen.content.length > 420 ? '...' : ''),
      category: chosen.category,
      sourceUrl: chosen.sourceUrl,
      imageUrl: chosen.imageUrl || FALLBACK_BACKGROUNDS[Math.floor(Math.random() * FALLBACK_BACKGROUNDS.length)],
    };
  } catch (err) {
    console.warn('[Trivia Wikipedia Fallback] Error:', err);
    return null;
  }
}

export async function generateAndSaveTrivia(
  preferredCategories?: string[],
  dislikedCategories?: string[],
  excludeTitles: string[] = []
) {
  let triviaData: {
    title: string;
    content: string;
    category: string;
    sourceUrl?: string;
    imageUrl?: string;
  } | null = null;

  // 1. Tentative IA via Groq si clé configurée
  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (apiKey) {
      const systemPrompt = `Tu es un assistant expert en culture générale.
Ta tâche est de générer une anecdote insolite, amusante et surtout VÉRIDIQUE qui permet de "dormir moins bête".
Choisis un sujet original et inattendu (science, histoire, espace, culture tunisienne, nature, art, etc.).
Réponds UNIQUEMENT avec un objet JSON valide, sans aucun texte autour. Ne mets pas de bloc markdown de code.
Le format JSON doit être exactement celui-ci :
{
  "title": "Un titre accrocheur",
  "content": "L'explication en 3-4 phrases maximum.",
  "category": "Une catégorie (ex: Histoire, Science, Culture, Gastronomie, Espace, Art)",
  "sourceUrl": "Un lien Wikipédia valide"
}`;

      let userPrompt = "Génère une nouvelle anecdote surprenante.";
      if (preferredCategories && preferredCategories.length > 0) {
        userPrompt += ` Choisis de préférence un sujet lié à l'une de ces catégories : ${preferredCategories.join(', ')}.`;
      }
      if (dislikedCategories && dislikedCategories.length > 0) {
        userPrompt += ` N'écris absolument PAS d'anecdote sur les catégories suivantes : ${dislikedCategories.join(', ')}.`;
      }
      if (excludeTitles.length > 0) {
        userPrompt += ` Évite absolument ces sujets déjà vus : ${excludeTitles.slice(-10).join(', ')}.`;
      }

      const primaryModel = 'qwen/qwen3.8-27b';
      const { isGroqModelAvailable, recordGroqModelStatus } = await import('@/lib/5amem/groq-guard');
      if (!isGroqModelAvailable(primaryModel)) {
        throw new Error('Groq quota cooldown');
      }

      const callGroq = async (withJsonFormat: boolean) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
          return await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${apiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: primaryModel,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt }
              ],
              temperature: 0.95,
              max_tokens: 550,
              reasoning_effort: "none",
              ...(withJsonFormat ? { response_format: { type: "json_object" } } : {})
            }),
            signal: controller.signal
          });
        } finally {
          clearTimeout(timer);
        }
      };

      let response = await callGroq(true);
      if (!response.ok && response.status === 400) {
        response = await callGroq(false);
      }
      recordGroqModelStatus(primaryModel, response.status, response.headers.get('retry-after'));

      if (response.ok) {
        const data = await response.json();
        const contentText = data.choices[0]?.message?.content;
        if (contentText) {
          let parsed: any;
          try {
            parsed = JSON.parse(contentText);
          } catch {
            const cleaned = contentText
              .replace(/<think>[\s\S]*?<\/think>/gi, '')
              .replace(/```json/gi, '')
              .replace(/```/g, '')
              .trim();
            parsed = JSON.parse(cleaned);
          }
          let finalImageUrl = FALLBACK_BACKGROUNDS[Math.floor(Math.random() * FALLBACK_BACKGROUNDS.length)];
          try {
            if (parsed.sourceUrl && parsed.sourceUrl.includes('wikipedia.org/wiki/')) {
              const title = parsed.sourceUrl.split('/wiki/').pop();
              if (title) {
                const domainMatch = parsed.sourceUrl.match(/https?:\/\/([a-z]{2,3})\.wikipedia\.org/);
                const lang = domainMatch ? domainMatch[1] : 'fr';
                const wikiResponse = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${title}`);
                if (wikiResponse.ok) {
                  const wikiData = await wikiResponse.json();
                  if (wikiData.thumbnail?.source) {
                    finalImageUrl = wikiData.thumbnail.source;
                  }
                }
              }
            }
          } catch {}

          triviaData = {
            title: parsed.title,
            content: parsed.content,
            category: parsed.category || 'Culture',
            sourceUrl: parsed.sourceUrl || '',
            imageUrl: finalImageUrl,
          };
        }
      }
    }
  } catch (err) {
    console.warn("Groq fallback triggered:", err);
  }

  // 2. Fallback infaillible via Wikipedia Featured / OnThisDay si Groq absent ou en échec
  if (!triviaData) {
    triviaData = await fetchWikipediaFeaturedTrivia(excludeTitles);
  }

  if (!triviaData) {
    return { success: false, error: "Aucune nouvelle source disponible pour le moment." };
  }

  const generatedId = `trivia_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  let savedId = generatedId;
  let savedInAdmin = false;

  // 3. Sauvegarde optionnelle Admin Firestore (ne doit jamais bloquer le retour si non configuré)
  try {
    const db = getAdminFirestore();
    const docRef = db.collection('trivia_ai_generated').doc();
    savedId = docRef.id;
    await docRef.set({
      id: savedId,
      title: triviaData.title,
      content: triviaData.content,
      category: triviaData.category,
      sourceUrl: triviaData.sourceUrl || '',
      imageUrl: triviaData.imageUrl,
      createdAt: Date.now()
    });
    savedInAdmin = true;
  } catch (adminErr) {
    // Normal en local/Vercel sans service account admin — le client prendra le relais
  }

  return {
    success: true,
    savedInAdmin,
    trivia: {
      id: savedId,
      title: triviaData.title,
      content: triviaData.content,
      category: triviaData.category,
      sourceUrl: triviaData.sourceUrl || '',
      imageUrl: triviaData.imageUrl || FALLBACK_BACKGROUNDS[0],
      createdAt: Date.now()
    }
  };
}
