
import { HubSpotConfig, Customer } from "../types";

export async function fetchHubSpotCompanies(config: HubSpotConfig): Promise<Customer[]> {
  if (!config.accessToken) return [];

  const properties = [
    config.propName || 'name',
    config.propAddress || 'address',
    config.propSSPerson || 'hubspot_owner_id', // デフォルトは所有者ID
    config.propTier || 'tier'
  ].filter(Boolean);

  const url = `https://api.hubapi.com/crm/v3/objects/companies?limit=100&properties=${properties.join(',')}`;

  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`HubSpot API Error: ${response.statusText}`);
    }

    const data = await response.json();
    
    return data.results.map((res: any) => ({
      id: res.id,
      hubspotId: res.id,
      name: res.properties[config.propName || 'name'] || '不明な会社名',
      address: res.properties[config.propAddress || 'address'] || '',
      salesPerson: res.properties[config.propSSPerson] || '未割当',
      tier: res.properties[config.propTier] || '設定なし',
      isGeocoded: false
    })).filter((c: any) => c.address); // 住所がないものは除外
    
  } catch (error) {
    console.error("HubSpot fetch failed:", error);
    throw error;
  }
}
