
import { GoogleGenAI, Type } from "@google/genai";
import { Customer, GeocodeResult, AnalysisResponse, GroundingLink } from "../types";

const MODEL_NAME = "gemini-2.5-flash";

export async function geocodeAddressBatch(addresses: string[]): Promise<(GeocodeResult | null)[]> {
  if (addresses.length === 0) return [];
  
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `以下の住所リストを解析し、それぞれの緯度(lat)と経度(lng)を特定してください。
住所が特定できない場合は、lat/lngを0にして返してください。

住所リスト:
${addresses.map((a, i) => `${i + 1}. ${a}`).join('\n')}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              lat: { type: Type.NUMBER },
              lng: { type: Type.NUMBER },
              formattedAddress: { type: Type.STRING }
            },
            required: ["lat", "lng", "formattedAddress"],
          }
        }
      }
    });

    const jsonStr = (response.text || "").trim();
    if (!jsonStr) return addresses.map(() => null);

    const results = JSON.parse(jsonStr) as GeocodeResult[];
    return results.map(r => (r.lat === 0 || r.lng === 0) ? null : r);
  } catch (error) {
    console.error("Batch geocoding failed:", error);
    return addresses.map(() => null);
  }
}

export async function calculateOptimalRoute(
  selectedCustomers: Customer[],
  userLocation?: { latitude: number; longitude: number }
): Promise<AnalysisResponse> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const customerList = selectedCustomers
    .map((c, i) => `${i + 1}. ${c.name}: ${c.address}`)
    .join("\n");

  const prompt = `あなたは熟練のルート配送・営業担当です。以下の顧客リストを巡回するための「最も効率的なルート」を提案してください。
Googleマップの情報を活用し、以下の構成で回答してください。

1. 【推奨ルート順序】
現在地（緯度:${userLocation?.latitude}, 経度:${userLocation?.longitude}）を出発点として、移動距離と時間が最短になる順序を番号付きで教えてください。

2. 【ルートの解説】
なぜこの順番が良いのか、渋滞回避やエリアのまとまりなどの観点で簡潔に説明してください。

3. 【訪問アドバイス】
周辺の駐車場情報や、休憩に使えそうな場所があれば示唆してください。

訪問予定リスト:
${customerList}`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: userLocation
          }
        }
      },
    });

    const text = response.text || "ルートを算出できませんでした。";
    const links: GroundingLink[] = [];
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      chunks.forEach((chunk: any) => {
        if (chunk.maps) {
          links.push({
            title: chunk.maps.title || "Google Mapsで確認",
            uri: chunk.maps.uri
          });
        }
      });
    }

    return { text, links };
  } catch (error) {
    console.error("Route calculation failed:", error);
    return { text: "ルートの計算中にエラーが発生しました。", links: [] };
  }
}

export async function analyzeWithGoogleMaps(
  customers: Customer[], 
  userLocation?: { latitude: number; longitude: number }
): Promise<AnalysisResponse> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const customerList = customers
    .filter(c => c.isGeocoded)
    .map(c => `- ${c.name}: ${c.address} (${c.tier || 'No Tier'})`)
    .slice(0, 50)
    .join("\n");
  
  const prompt = `あなたは優秀なエリアマーケティング担当です。以下の顧客リストと地図情報を活用して分析を行ってください。
1. エリアごとの顧客分布の傾向
2. 現在地（もしあれば）からの効率的な営業訪問ルートの提案
3. 顧客の周辺にある、営業の拠点として使えそうな施設や競合情報の示唆
4. 次の具体的な営業戦略アドバイス

顧客リスト:
${customerList}`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: userLocation
          }
        }
      },
    });

    const text = response.text || "分析結果を取得できませんでした。";
    const links: GroundingLink[] = [];
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      chunks.forEach((chunk: any) => {
        if (chunk.maps) {
          links.push({
            title: chunk.maps.title || "Google Mapsで確認",
            uri: chunk.maps.uri
          });
        }
      });
    }

    return { text, links };
  } catch (error) {
    console.error("Analysis with Maps grounding failed:", error);
    return { text: "分析中にエラーが発生しました。", links: [] };
  }
}
