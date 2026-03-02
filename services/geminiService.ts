
import { GoogleGenAI, Type } from "@google/genai";
import { HealthMetrics, Language } from "../types";

export const analyzePPGData = async (data: number[], lang: Language): Promise<HealthMetrics> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const langName = lang === 'tr' ? 'TÜRKÇE' : 'KÜRTÇE (Kurmanji)';
  
  const prompt = `
    Aşağıda bir akıllı telefon kamerasından 10 saniye boyunca 30 FPS hızında kaydedilmiş parmak ucu kırmızı kanal ışık yoğunluğu verileri (PPG - Photoplethysmogram) bulunmaktadır.
    
    Veri Seti: [${data.join(', ')}]
    
    Senden beklenenler:
    1. Verideki periyodik tepeleri (systolic peaks) tespit ederek Nabız (BPM) değerini hesapla.
    2. Dalga morfolojisini inceleyerek Sistolik ve Diyastolik tansiyon değerlerini tahmin et.
    3. Kullanıcıya profesyonel bir sağlık özeti sun.
    4. Elde edilen değerlere göre (normal, yüksek, düşük) kullanıcıya özel 3-4 adet kısa ve uygulanabilir tavsiye notu (recommendations) oluştur.
    
    Tavsiye Notları Örnekleri: "Tuz tüketimini azaltın", "Düzenli yürüyüş yapın", "Derin nefes egzersizleri deneyin", "Sıvı alımını artırın".
    
    Tüm metin içerikleri ${langName} dilinde olmalıdır.
    Yanıtı JSON formatında ver.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bpm: { type: Type.NUMBER, description: "Dakikadaki nabız sayısı" },
            systolic: { type: Type.NUMBER, description: "Sistolik kan basıncı" },
            diastolic: { type: Type.NUMBER, description: "Diyastolik kan basıncı" },
            confidence: { type: Type.NUMBER, description: "Güven skoru (0.0 - 1.0)" },
            analysis: { type: Type.STRING, description: `Kullanıcıya yönelik ${langName} analiz özeti` },
            recommendations: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: `Değerlere göre ${langName} tavsiye listesi`
            }
          },
          required: ["bpm", "systolic", "diastolic", "confidence", "analysis", "recommendations"]
        }
      }
    });

    if (!response.text) {
      throw new Error("AI yanıt vermedi.");
    }

    return JSON.parse(response.text.trim());
  } catch (error) {
    console.error("Gemini analiz hatası:", error);
    throw error;
  }
};
