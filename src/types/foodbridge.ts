import type { Timestamp } from 'firebase/firestore';

export enum UserRole {
  ADMIN = 'ADMIN',
  ORG_DONOR = 'ORG_DONOR',
  INDIVIDUAL_DONOR = 'INDIVIDUAL_DONOR',
  NGO = 'NGO',
  VOLUNTEER = 'VOLUNTEER',
}

export enum AccountStatus {
  EMAIL_VERIFICATION_PENDING = 'EMAIL_VERIFICATION_PENDING',
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  ACTIVE = 'ACTIVE',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

export enum DonationStatus {
  AVAILABLE = 'AVAILABLE',
  PARTIALLY_CLAIMED = 'PARTIALLY_CLAIMED',
  FULLY_CLAIMED = 'FULLY_CLAIMED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

export enum RequestStatus {
  REQUEST_SUBMITTED = 'REQUEST_SUBMITTED',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

export enum CollectionStatus {
  ACCEPTED = 'ACCEPTED',
  READY_FOR_PICKUP = 'READY_FOR_PICKUP',
  PICKED_UP = 'PICKED_UP',
  IN_TRANSIT = 'IN_TRANSIT',
  DELIVERED_TO_NGO = 'DELIVERED_TO_NGO',
  DISTRIBUTED = 'DISTRIBUTED',
  COMPLETED = 'COMPLETED',
}

export const FOOD_CATEGORIES = [
  'Cooked Meals',
  'Rice Items',
  'Chapati and Curry',
  'Breakfast',
  'Bakery Products',
  'Fruits',
  'Vegetables',
  'Packed Meals',
  'Groceries',
  'Other',
] as const;

export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export const FOOD_TYPES = ['Vegetarian', 'Non-Vegetarian', 'Vegan'] as const;
export type FoodType = (typeof FOOD_TYPES)[number];

export const QUANTITY_UNITS = ['Meals', 'Plates', 'Kilograms', 'Packets'] as const;
export type QuantityUnit = (typeof QUANTITY_UNITS)[number];

export const BENEFICIARY_CATEGORIES = [
  'Orphanages',
  'Homeless People',
  'Poor Families',
  'Old-Age Homes',
  'Shelter Homes',
  'Other Underprivileged Communities',
] as const;
export type BeneficiaryCategory = (typeof BENEFICIARY_CATEGORIES)[number];

export const ORGANIZATION_TYPES = [
  'Hotel',
  'Restaurant',
  'Hostel',
  'College Mess',
  'Marriage / Banquet Hall',
  'Catering Service',
  'Corporate Cafeteria',
  'Bakery / Supermarket',
] as const;

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  accountStatus: AccountStatus;
  organizationName: string;
  organizationType: string;
  city: string;
  state: string;
  serviceAreas: string;
  beneficiaryCategories: string;
  peopleServed: number;
  collectionCapacity: string;
  hasTransport: boolean;
  availability: string;
  verifiedBadge: boolean;
  isSampleData: boolean;
  latitude: number;
  longitude: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateProfile {
  uid: string;
  email: string;
  phone: string;
  fullAddress: string;
  pinCode: string;
  ownerManagerName: string;
  registrationNumber: string;
  fssaiNumber: string;
  documentNotes: string;
  preferredArea: string;
  emailVerified: boolean;
  updatedAt?: Timestamp;
}

export interface FoodDonation {
  id: string;
  donationCode: string;
  donorUid: string;
  donorName: string;
  donorRole: 'ORG_DONOR' | 'INDIVIDUAL_DONOR';
  foodName: string;
  category: FoodCategory;
  description: string;
  foodType: FoodType;
  quantity: number;
  remainingQuantity: number;
  quantityUnit: QuantityUnit;
  estimatedMeals: number;
  preparationDatetime: string;
  lastSafeConsumptionDatetime: string;
  pickupDeadline: string;
  storageConditions: string;
  allergenInfo: string;
  safetyDeclared: boolean;
  imageUrl: string;
  pickupArea: string;
  city: string;
  pinCode: string;
  latitude: number;
  longitude: number;
  additionalInstructions: string;
  status: DonationStatus;
  isSampleData: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DonationPickupContact {
  donorUid: string;
  pickupAddress: string;
  contactPerson: string;
  contactNumber: string;
  updatedAt?: Timestamp;
}

export interface FoodRequest {
  id: string;
  donationId: string;
  donationCode: string;
  foodName: string;
  donorUid: string;
  donorName: string;
  ngoUid: string;
  ngoName: string;
  requestedQuantity: number;
  approvedQuantity: number;
  quantityUnit: string;
  estimatedMeals: number;
  status: RequestStatus;
  pickupCode: string;
  notes: string;
  isSampleData: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FoodCollection {
  id: string;
  requestId: string;
  donationId: string;
  donationCode: string;
  foodName: string;
  donorUid: string;
  donorName: string;
  ngoUid: string;
  ngoName: string;
  volunteerUid: string;
  volunteerName: string;
  collectedQuantity: number;
  distributedQuantity: number;
  quantityUnit: string;
  pickupCode: string;
  pickupVerified: boolean;
  pickupLocation: string;
  deliveryLocation: string;
  pickupLat: number;
  pickupLng: number;
  deliveryLat: number;
  deliveryLng: number;
  vehicleDetails: string;
  pickupDate: string;
  pickupTime: string;
  collectionStatus: CollectionStatus;
  collectionImage: string;
  deliveryImage: string;
  remarks: string;
  isSampleData: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FoodDistribution {
  id: string;
  collectionId: string;
  donationId: string;
  donationCode: string;
  foodName: string;
  ngoUid: string;
  ngoName: string;
  volunteerName: string;
  quantityDistributed: number;
  quantityUnit: string;
  peopleBenefited: number;
  beneficiaryCategory: BeneficiaryCategory;
  distributionArea: string;
  distributionDate: string;
  distributionImage: string;
  remarks: string;
  isSampleData: boolean;
  createdAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  senderUid: string;
  title: string;
  message: string;
  type: 'SYSTEM' | 'DONATION' | 'REQUEST' | 'COLLECTION' | 'DISTRIBUTION' | 'APPROVAL' | 'SAFETY';
  relatedId: string;
  read: boolean;
  createdAt?: Timestamp;
}

export interface Complaint {
  id: string;
  reporterUid: string;
  reporterName: string;
  subject: string;
  description: string;
  category: 'Food Safety' | 'Pickup Delay' | 'No-Show' | 'Quantity Mismatch' | 'Other';
  relatedDonationId: string;
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';
  adminNotes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: Timestamp;
}

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_food_rescue_1796998507977.jpg',
  vegRice: '/src/assets/images/food_veg_rice_1796998506981.jpg',
  freshProduce: '/src/assets/images/food_fresh_produce_1796998509260.jpg',
  idliSambar: '/src/assets/images/food_idli_sambar_1796998510482.jpg',
  communityDistribution: '/src/assets/images/community_distribution_1796998510197.jpg',
} as const;

export function getCategoryImage(category: string): string {
  switch (category) {
    case 'Rice Items':
    case 'Cooked Meals':
    case 'Packed Meals':
      return GENERATED_IMAGES.vegRice;
    case 'Breakfast':
    case 'Chapati and Curry':
    case 'Bakery Products':
      return GENERATED_IMAGES.idliSambar;
    case 'Vegetables':
    case 'Fruits':
    case 'Groceries':
      return GENERATED_IMAGES.freshProduce;
    default:
      return GENERATED_IMAGES.hero;
  }
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function generateSafeId(prefix: string): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const arr = new Uint8Array(10);
  crypto.getRandomValues(arr);
  let suffix = '';
  for (let i = 0; i < arr.length; i++) {
    suffix += chars[arr[i] % chars.length];
  }
  return `${prefix}_${suffix}`;
}

export function generatePickupCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  let code = '';
  for (let i = 0; i < arr.length; i++) {
    code += chars[arr[i] % chars.length];
  }
  return code;
}

export function generateDonationCode(): string {
  const digits = new Uint32Array(1);
  crypto.getRandomValues(digits);
  const num = (digits[0] % 9000) + 1000;
  return `FB-${new Date().getFullYear()}-${num}`;
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case UserRole.ADMIN:
      return 'Administrator';
    case UserRole.ORG_DONOR:
      return 'Hotel / Restaurant / Hostel Donor';
    case UserRole.INDIVIDUAL_DONOR:
      return 'Individual Donor';
    case UserRole.NGO:
      return 'NGO / Food Recovery Org';
    case UserRole.VOLUNTEER:
      return 'Volunteer';
  }
}

export function formatStatusLabel(status: string): string {
  return status
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}
