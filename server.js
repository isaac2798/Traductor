import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import fetch from "node-fetch";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public"));

// 🔹 Obtener definición en inglés usando Free Dictionary API
async function getEnglishDefinition(word) {
  try {
    const cleanWord = word.toLowerCase().trim();
    const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord)}`;
    
    console.log(`📖 Buscando definición EN INGLÉS para: "${cleanWord}"`);
    
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });

    if (!res.ok) {
      console.log(`❌ No se encontró definición en inglés para: ${word} (Status: ${res.status})`);
      return "Definición no disponible";
    }

    const data = await res.json();
    
    if (!Array.isArray(data) || data.length === 0) {
      return "Definición no disponible";
    }

    const meaning = data[0].meanings?.[0];
    const definition = meaning?.definitions?.[0]?.definition;
    
    if (definition) {
      console.log(`✅ Definición en inglés encontrada: ${definition.substring(0, 50)}...`);
      return definition;
    }
    
    return "Definición no disponible";
    
  } catch (err) {
    console.error("❌ Error al obtener definición en inglés:", err.message);
    return "Definición no disponible";
  }
}

// 🔹 Obtener definición en español usando RAE/DLE indirecto
async function getSpanishDefinition(word) {
  try {
    const cleanWord = word.toLowerCase().trim();
    
    console.log(`📖 Buscando definición EN ESPAÑOL para: "${cleanWord}"`);
    
    // Intentar primero con la API de diccionario español
    const url = `https://api.dictionaryapi.dev/api/v2/entries/es/${encodeURIComponent(cleanWord)}`;
    
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });

    if (!res.ok) {
      console.log(`❌ No se encontró definición en español para: ${word} (Status: ${res.status})`);
      
      // Fallback: traducir al inglés, buscar definición en inglés, y traducir de vuelta
      console.log(`🔄 Intentando método alternativo (traducir → definir → traducir)`);
      try {
        const translatedWord = await translateText(word, "es", "en");
        console.log(`   📝 Palabra traducida al inglés: "${translatedWord}"`);
        
        const englishDef = await getEnglishDefinition(translatedWord);
        
        if (englishDef !== "Definición no disponible") {
          const spanishDef = await translateText(englishDef, "en", "es");
          console.log(`   ✅ Definición traducida al español: ${spanishDef.substring(0, 50)}...`);
          return spanishDef;
        }
      } catch (fallbackErr) {
        console.error(`   ❌ Error en método alternativo:`, fallbackErr.message);
      }
      
      return "Definición no disponible";
    }

    const data = await res.json();
    
    if (!Array.isArray(data) || data.length === 0) {
      return "Definición no disponible";
    }

    const meaning = data[0].meanings?.[0];
    const definition = meaning?.definitions?.[0]?.definition;
    
    if (definition) {
      console.log(`✅ Definición en español encontrada: ${definition.substring(0, 50)}...`);
      return definition;
    }
    
    return "Definición no disponible";
    
  } catch (err) {
    console.error("❌ Error al obtener definición en español:", err.message);
    return "Definición no disponible";
  }
}

// 🔹 Detectar idioma (inglés o español) - MEJORADO
function detectLanguage(text) {
  const lowerText = text.toLowerCase();
  
  // Caracteres únicos del español
  const spanishChars = /[áéíóúñüÁÉÍÓÚÑÜ¿¡]/;
  
  // Palabras comunes en español (ampliadas)
  const commonSpanishWords = /\b(el|la|los|las|un|una|unos|unas|de|del|en|y|o|es|está|están|que|por|para|con|sin|no|sí|su|sus|mi|mis|tu|tus|al|como|pero|más|menos|todo|toda|todos|todas|esta|este|estos|estas|hay|ser|estar|hacer|haber|poder|decir|ir|ver|dar|saber|querer|muy|bien|mal|aquí|ahí|allí|ahora|hoy|ayer|mañana|soy|eres|somos|son|estoy|estás|están|tengo|tienes|tiene|tienen|hola|adiós|gracias|por favor|bueno|buena|casa|perro|gato|agua|comida|día|noche|persona|hombre|mujer|niño|niña|año|mes|día|hora|tiempo|cosa|parte|mundo|vida|mano|ojo|cabeza)\b/i;
  
  // Terminaciones verbales típicas del español
  const spanishVerbs = /\b\w+(ar|er|ir|ando|iendo|ado|ido)\b/i;
  
  // Palabras comunes en inglés (para descartar)
  const commonEnglishWords = /\b(the|is|are|was|were|be|have|has|had|do|does|did|will|would|can|could|should|may|might|must|to|of|and|or|but|in|on|at|for|with|about|as|by|from|up|this|that|these|those|i|you|he|she|it|we|they|me|him|her|us|them|my|your|his|its|our|their|what|which|who|when|where|why|how|all|each|every|both|few|more|most|some|such|no|not|only|own|same|so|than|too|very|hello|goodbye|thank|please|good|bad|house|dog|cat|water|food|day|night|person|man|woman|child|year|month|hour|time|thing|world|life|hand|eye|head)\b/i;
  
  // 1. Si tiene caracteres especiales del español, definitivamente es español
  if (spanishChars.test(text)) {
    console.log("✅ Idioma detectado: ESPAÑOL (caracteres especiales: ñ, á, é, í, ó, ú, ü, ¿, ¡)");
    return "es";
  }
  
  // 2. Contar palabras en español vs inglés
  const spanishWordMatches = lowerText.match(commonSpanishWords);
  const englishWordMatches = lowerText.match(commonEnglishWords);
  const spanishVerbMatches = lowerText.match(spanishVerbs);
  
  const spanishScore = (spanishWordMatches ? spanishWordMatches.length : 0) + 
                       (spanishVerbMatches ? spanishVerbMatches.length * 0.5 : 0);
  const englishScore = englishWordMatches ? englishWordMatches.length : 0;
  
  console.log(`📊 Puntuación: Español=${spanishScore}, Inglés=${englishScore}`);
  
  // 3. Si hay más palabras en español, es español
  if (spanishScore > englishScore) {
    console.log("✅ Idioma detectado: ESPAÑOL (palabras comunes detectadas)");
    return "es";
  }
  
  // 4. Si hay palabras en inglés, probablemente es inglés
  if (englishScore > 0) {
    console.log("✅ Idioma detectado: INGLÉS (palabras comunes detectadas)");
    return "en";
  }
  
  // 5. Por defecto, asumimos inglés
  console.log("⚠️ Idioma detectado: INGLÉS (por defecto, no se detectó patrón claro)");
  return "en";
}

// 🔹 Traducir usando MyMemory Translation API (GRATUITA)
async function translateText(text, sourceLang, targetLang, retries = 2) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`Intento ${attempt}: Traduciendo "${text.substring(0, 30)}..." de ${sourceLang} a ${targetLang}`);
      
      // MyMemory API - Sin API key necesaria para uso básico
      const langPair = `${sourceLang}|${targetLang}`;
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${langPair}`;
      
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0'
        }
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error(`Error MyMemory (${res.status}):`, errorText);
        throw new Error(`Error de traducción: ${res.status}`);
      }

      const data = await res.json();
      
      // MyMemory devuelve estructura: { responseData: { translatedText: "..." } }
      if (!data.responseData || !data.responseData.translatedText) {
        console.error("Respuesta inesperada de MyMemory:", data);
        throw new Error("Respuesta sin traducción");
      }
      
      const translation = data.responseData.translatedText;
      console.log(`✅ Traducción exitosa: "${translation.substring(0, 50)}..."`);
      return translation;

    } catch (err) {
      console.error(`Error en intento ${attempt}:`, err.message);
      
      if (attempt === retries) {
        // Si es el último intento, lanzar error
        throw new Error(`No se pudo traducir después de ${retries} intentos: ${err.message}`);
      }
      
      // Esperar antes de reintentar
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

// 🔹 Endpoint principal de traducción
app.post("/api/translate", async (req, res) => {
  console.log("\n" + "=".repeat(60));
  console.log("📥 Nueva solicitud de traducción");
  console.log("=".repeat(60));
  
  try {
    let { text, targetLang } = req.body;

    // Validación de entrada
    if (!text || typeof text !== 'string') {
      console.error("❌ Texto inválido:", text);
      return res.status(400).json({ 
        ok: false, 
        error: "Texto inválido o vacío" 
      });
    }

    text = text.trim();
    
    if (text.length === 0) {
      console.error("❌ Texto vacío");
      return res.status(400).json({ 
        ok: false, 
        error: "El texto está vacío" 
      });
    }

    if (text.length > 5000) {
      console.error("❌ Texto demasiado largo:", text.length);
      return res.status(400).json({ 
        ok: false, 
        error: "El texto es demasiado largo (máximo 5000 caracteres)" 
      });
    }

    console.log("📝 Texto original:", text);
    console.log("🎯 Idioma objetivo solicitado:", targetLang || "auto");

    // Detectar idioma de origen
    const detectedLang = detectLanguage(text);
    console.log("🔍 Idioma detectado:", detectedLang);

    // Determinar idioma objetivo
    if (!targetLang || !["en", "es"].includes(targetLang)) {
      targetLang = detectedLang === "en" ? "es" : "en";
      console.log("🔄 Idioma objetivo auto-seleccionado:", targetLang);
    }

    // Si el idioma detectado es el mismo que el objetivo, invertir
    if (detectedLang === targetLang) {
      targetLang = detectedLang === "en" ? "es" : "en";
      console.log("🔁 Idioma invertido automáticamente a:", targetLang);
    }

    console.log(`\n🌐 Traduciendo: ${detectedLang} → ${targetLang}\n`);

    // 🔸 Realizar traducción principal
    let translation;
    try {
      translation = await translateText(text, detectedLang, targetLang);
    } catch (err) {
      console.error("❌ Error en traducción principal:", err.message);
      return res.status(500).json({
        ok: false,
        error: "Error al traducir el texto",
        details: err.message
      });
    }

    // 🔸 Obtener definición según el idioma detectado
    let originalDefinition = "Definición no disponible";
    let translatedDefinition = "Definición no disponible";

    const isSingleWord = !text.includes(" ") && text.length > 1 && text.length < 30;
    
    if (isSingleWord) {
      console.log("\n📖 Es una palabra única, buscando definición...");
      
      if (detectedLang === "en") {
        // Palabra en inglés: buscar definición en inglés
        console.log("🔍 Buscando definición para palabra INGLESA...");
        originalDefinition = await getEnglishDefinition(text);
        
        // Traducir la definición al español
        if (originalDefinition !== "Definición no disponible") {
          try {
            console.log("🔄 Traduciendo definición de inglés a español...");
            translatedDefinition = await translateText(originalDefinition, "en", "es");
          } catch (err) {
            console.error("⚠️ Error al traducir definición:", err.message);
            translatedDefinition = "Error al traducir definición";
          }
        }
      } else if (detectedLang === "es") {
        // Palabra en español: buscar definición en español
        console.log("🔍 Buscando definición para palabra ESPAÑOLA...");
        originalDefinition = await getSpanishDefinition(text);
        
        // Traducir la definición al inglés
        if (originalDefinition !== "Definición no disponible") {
          try {
            console.log("🔄 Traduciendo definición de español a inglés...");
            translatedDefinition = await translateText(originalDefinition, "es", "en");
          } catch (err) {
            console.error("⚠️ Error al traducir definición:", err.message);
            translatedDefinition = "Error al traducir definición";
          }
        }
      }
    } else {
      console.log("\n⚠️ No es una palabra única, omitiendo búsqueda de definición");
    }

    // Respuesta exitosa
    const response = {
      ok: true,
      detected_language_code: detectedLang,
      detected_language_name: detectedLang === "en" ? "English" : "Español",
      target_language_code: targetLang,
      target_language_name: targetLang === "en" ? "English" : "Español",
      original_text: text,
      translation: translation,
      original_definition: originalDefinition,
      translated_definition: translatedDefinition
    };

    console.log("\n✅ Respuesta exitosa:");
    console.log("   - Traducción:", translation.substring(0, 50) + "...");
    console.log("   - Definición original:", originalDefinition.substring(0, 50) + "...");
    console.log("=".repeat(60) + "\n");

    res.json(response);

  } catch (err) {
    console.error("\n❌ ERROR GENERAL:", err);
    console.error("Stack:", err.stack);
    console.log("=".repeat(60) + "\n");
    
    res.status(500).json({ 
      ok: false, 
      error: "Error interno del servidor",
      details: err.message 
    });
  }
});

// 🔹 Endpoint de prueba
app.get("/api/health", (req, res) => {
  res.json({ 
    ok: true, 
    message: "Servidor de traducción funcionando correctamente",
    timestamp: new Date().toISOString(),
    services: {
      translation: "MyMemory Translation API",
      dictionary: "Free Dictionary API"
    }
  });
});

// Manejo de rutas no encontradas
app.use((req, res) => {
  res.status(404).json({ 
    ok: false, 
    error: "Ruta no encontrada" 
  });
});

// Manejo de errores global
app.use((err, req, res, next) => {
  console.error("Error no manejado:", err);
  res.status(500).json({
    ok: false,
    error: "Error interno del servidor",
    details: err.message
  });
});

// Iniciar servidor
app.listen(port, () => {
  console.log("\n" + "=".repeat(60));
  console.log("🚀 SERVIDOR DE TRADUCCIÓN INICIADO");
  console.log("=".repeat(60));
  console.log(`📡 URL: http://localhost:${port}`);
  console.log(`✅ Endpoint traducción: POST /api/translate`);
  console.log(`✅ Health check: GET /api/health`);
  console.log(`📦 Sirviendo archivos estáticos desde: ./public`);
  console.log(`🌐 API de traducción: MyMemory (gratuita)`);
  console.log("=".repeat(60) + "\n");
});