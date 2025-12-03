export interface ItemInfo {
  name: string;
  brand: string;
  category: string;
  colors: string[];
  materials: string[];
  pattern: string;
  style: string;
  quality_level: 'Low' | 'Medium' | 'High';
}

export interface StoreListing {
  store_name: string;
  product_title: string;
  estimated_price: string;
  price_value: number; // For sorting
  currency: string;
  availability: string;
  reliability: 'High' | 'Medium' | 'Low';
  url_hint: string;
}

export interface PriceComparison {
  best_deal_store: string;
  price_difference_explanation: string;
  replica_check: 'Likely Authentic' | 'Potential Replica' | 'Unsure';
  smart_recommendation: string;
}

export interface AlternativeItem {
  name: string;
  price_range: string;
  key_feature: string;
}

export interface AnalysisResult {
  item_info: ItemInfo;
  stores: StoreListing[];
  price_comparison: PriceComparison;
  alternatives: {
    cheap_dupe: AlternativeItem;
    medium_option: AlternativeItem;
    premium_version: AlternativeItem;
  };
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AppState {
  status: 'idle' | 'analyzing' | 'success' | 'error';
  image: File | null;
  imagePreview: string | null;
  result: AnalysisResult | null;
  chatMessages: ChatMessage[];
  isChatLoading: boolean;
  error?: string;
}