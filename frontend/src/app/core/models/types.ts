export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  avatar?: string;
  isActive: boolean;
  favorites: string[] | PaintColor[];
  createdAt?: string;
  updatedAt?: string;
  projectCount?: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface WallMask {
  id: string;
  name: string;
  type: 'polygon' | 'brush';
  mode: 'add' | 'subtract';
  points: Point2D[];
  closed?: boolean;
  brushMaskDataUrl?: string;
  brushSize?: number;
  colorHex?: string;
  colorName?: string;
}

export interface SelectedColorConfig {
  regionId: string;
  colorId?: string;
  name: string;
  hexCode: string;
  finish: string;
  opacity: number;
  blendMode: 'multiply' | 'color';
}

export interface AppliedPatternConfig {
  regionId: string;
  patternId?: string;
  name: string;
  imageUrl: string;
  scale: number;
  rotation: number;
  opacity: number;
}

export interface EditorSettings {
  blendMode: 'multiply' | 'color';
  opacity: number;
  brightness: number;
  saturation: number;
  finish: string;
}

export interface DesignVersion {
  _id?: string;
  versionNumber: number;
  label: string;
  finalImageUrl?: string;
  wallMasks: WallMask[];
  selectedColors: SelectedColorConfig[];
  appliedPatterns: AppliedPatternConfig[];
  editorSettings: EditorSettings;
  createdAt: string;
}

export interface PaintEstimate {
  unit: 'ft' | 'm';
  wallWidth: number;
  wallHeight: number;
  wallCount: number;
  doors: number;
  windows: number;
  coats: number;
  coveragePerLitre: number;
  includePrimer: boolean;
  paintPricePerLitre: number;
  primerPricePerLitre: number;
  labourCostPerUnitArea: number;
  currency: string;
  totalWallArea: number;
  excludedArea: number;
  paintableArea: number;
  paintLitres: number;
  primerLitres: number;
  materialCost: number;
  labourCost: number;
  totalBudget: number;
}

export interface Moodboard {
  _id?: string;
  title: string;
  style: string;
  wallColors: { name: string; hexCode: string; role: string }[];
  accentColors: { name: string; hexCode: string }[];
  textures: string[];
  flooring: string;
  furniture: string;
  lighting: string;
  rationale: string;
  createdAt?: string;
}

export interface Project {
  _id: string;
  userId: string;
  projectName: string;
  roomType?: string;
  notes?: string;
  originalImageUrl: string;
  originalWidth: number;
  originalHeight: number;
  finalImageUrl?: string;
  wallMasks: WallMask[];
  selectedColors: SelectedColorConfig[];
  appliedPatterns: AppliedPatternConfig[];
  editorSettings: EditorSettings;
  versions?: DesignVersion[];
  estimate?: PaintEstimate;
  moodboards?: Moodboard[];
  aiDesigns?: AiGeneratedDesign[];
  createdAt: string;
  updatedAt: string;
}

export interface FurnitureItem3d {
  id: string;
  type: 'sofa' | 'chair' | 'table' | 'lamp' | 'plant' | 'bed' | 'desk' | 'bookshelf' | 'cabinet';
  label: string;
  x: number;
  z: number;
  rotationY: number;
  colorHex: string;
}

export interface Scene3dConfig {
  _id?: string;
  name: string;
  template: 'Living Room' | 'Bedroom' | 'Kitchen' | 'Dining Room' | 'Study Room' | 'Office' | 'Hallway';
  primaryWallHex: string;
  accentWallHex: string;
  ceilingHex: string;
  floorMaterial: 'oak' | 'walnut' | 'kota' | 'travertine' | 'concrete';
  wallFinish: 'Matte' | 'Satin' | 'Gloss' | 'Textured' | 'Metallic' | 'Concrete';
  lightingMode:
    | 'Morning'
    | 'Noon'
    | 'Afternoon'
    | 'Golden Hour'
    | 'Evening'
    | 'Warm Indoor'
    | 'Cool Indoor'
    | 'Night';
  lightIntensity: number;
  colorTemp: number;
  ambientLevel: number;
  exposure: number;
  furniture: FurnitureItem3d[];
  updatedAt?: string;
}

export interface AiRecommendation {
  designName: string;
  primaryColor: string;
  primaryHex: string;
  secondaryColor?: string;
  secondaryHex?: string;
  accentColor?: string;
  accentHex?: string;
  finish: string;
  style?: string;
  explanation: string;
  catalogueMatch?: {
    matched: boolean;
    colorId?: string;
    name?: string;
    hexCode?: string;
  };
}

export interface AiRoomAnalysis {
  roomType?: string;
  existingWallColors?: string[];
  furnitureColors?: string[];
  flooringColors?: string[];
  lighting?: string;
  interiorStyle?: string;
  dominantColors?: string[];
  accentOpportunities?: string;
  summary?: string;
}

export interface AiGeneratedDesign {
  designVersion: number;
  generatedImageUrl: string;
  originalImageUrl: string;
  designName: string;
  description?: string;
  suggestedColors?: { name: string; hexCode: string; role: string }[];
  projectId?: string;
  createdAt?: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
  recommendations?: AiRecommendation[];
  generatedDesign?: AiGeneratedDesign;
  timestamp?: string;
}

export interface AiConversation {
  _id: string;
  title: string;
  activeImageUrl?: string;
  projectId?: string;
  analysis?: AiRoomAnalysis;
  recommendations?: AiRecommendation[];
  generatedDesigns?: AiGeneratedDesign[];
  messages: AiChatMessage[];
  updatedAt: string;
}

export interface PaintColor {
  _id: string;
  name: string;
  hexCode: string;
  shadeCode?: string;
  collectionTag?: string;
  rgb: { r: number; g: number; b: number };
  brand: string;
  category:
    | 'Warm'
    | 'Cool'
    | 'Neutral'
    | 'Pastel'
    | 'Accent'
    | 'Earth & Nature'
    | 'Modern Minimalism'
    | 'Coastal Serenity'
    | 'Contemporary Luxury'
    | 'Bold Expressions'
    | 'Dark & Dramatic'
    | 'Traditional Indian';
  finishes: string[];
  description: string;
  isActive: boolean;
}

export interface WallPattern {
  _id: string;
  name: string;
  description: string;
  category: 'Floral' | 'Geometric' | 'Minimalist' | 'Textured' | 'Concrete' | 'Wood' | 'Stone' | 'Metallic' | 'Decorative';
  finishType?: string;
  imageUrl: string;
  scale: number;
  rotation: number;
  opacity: number;
  isActive: boolean;
}

export interface ActivityLog {
  _id: string;
  userId?: { _id: string; name: string; email: string; role: string };
  activityType: string;
  description: string;
  timestamp: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
