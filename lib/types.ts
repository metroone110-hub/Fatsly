export type Locale = 'fr' | 'en';
export type Currency = 'FCFA' | 'EUR' | 'USD';

export type ProductCategory =
  | 't-shirts'
  | 'debardeurs'
  | 'manches-longues'
  | 'sweats'
  | 'pantalons'
  | 'casquettes'
  | 'accessoires';

export type GenderFilter = 'homme' | 'femme' | 'unisexe';

export type PaymentMethod = 'mobile_money' | 'stripe' | 'cod';
export type MobileMoneyProvider = 'wave' | 'orange' | 'mtn' | 'moov';
export type OrderStatus = 'en_attente' | 'payee' | 'expediee' | 'livree' | 'annulee';

export interface ZodiacSign {
  number: string; // '01' .. '12'
  slug: string;
  nameFr: string;
  nameEn: string;
  symbol: string;
  gothicInitial: string;
  datesFr: string;
  datesEn: string;
  elementFr: string;
  elementEn: string;
  accentColor: '#E10600' | '#1F4FD8' | '#0A0A0A';
  mottoFr: string;
  mottoEn: string;
  editorialFr: string;
  editorialEn: string;
}

export interface ProductColor {
  nameFr: string;
  nameEn: string;
  hex: string;
}

export interface ProductReview {
  id: string;
  productId?: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
  verified: boolean;
  photoUrl?: string;
  orderTrackingCode?: string;
}

export interface Product {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  category: ProductCategory;
  gender: GenderFilter;
  signSlug?: string;
  signNumber?: string;
  priceFcfa: number;
  descriptionFr: string;
  descriptionEn: string;
  fabricCareFr: string;
  fabricCareEn: string;
  colors: ProductColor[];
  images: string[];
  modelUrl?: string;
  visualType: 'photo' | 'studio-svg';
  available: boolean;
  sizeStock: Record<string, number>;
  featured?: boolean;
  isNew?: boolean;
  isTestItem?: boolean;
  accentColor?: '#E10600' | '#1F4FD8' | '#0A0A0A';
  reviews: ProductReview[];
}

export interface CartItem {
  productId: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  priceFcfa: number;
  size: string;
  color: string;
  quantity: number;
  image?: string;
  category: ProductCategory;
  signNumber?: string;
  accentColor?: string;
}

export interface ShippingCoordinates {
  lat: number;
  lng: number;
  placeId?: string;
  formattedAddress?: string;
}

export interface ShippingAddress {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  commune: string;
  street: string;
  country: string;
  notes?: string;
  coordinates?: ShippingCoordinates;
}

export interface Order {
  id: string;
  trackingCode: string;
  userId?: string;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: ShippingAddress;
  items: CartItem[];
  subtotalFcfa: number;
  discountFcfa: number;
  shippingFcfa: number;
  totalFcfa: number;
  promoCode?: string;
  paymentMethod: PaymentMethod;
  paymentProvider?: string;
  paymentStatus: 'pending' | 'paid' | 'failed';
  status: OrderStatus;
  createdAt: string;
}

export interface RestockAlert {
  id: string;
  productId: string;
  productName: string;
  size: string;
  email: string;
  createdAt: string;
  notified: boolean;
}

export interface PromoCode {
  code: string;
  discountPercent: number;
  active: boolean;
  usesCount: number;
}

export interface UserAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  city: string;
  commune: string;
  street: string;
  country: string;
  isDefault: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  zodiacSign?: string;
  role: 'customer' | 'admin';
  emailVerified?: boolean;
  notifyDrops: boolean;
  notifyOrders: boolean;
  addresses: UserAddress[];
  createdAt: string;
}
