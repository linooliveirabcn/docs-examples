export type ToolMode = "brush" | "rect" | "lasso" | "pan";

export type ImageSource = "gemini" | "flux" | "upload";

export interface ReferenceImageInput {
  id: string;
  dataUrl: string;
  mimeType: string;
  label: string;
  placement: string;
}

export interface GenerationMeta {
  prompt: string;
  style?: string;
  palette?: string;
  lighting?: string;
  resolution: "1K" | "2K" | "4K";
  source: ImageSource;
}

export interface Version {
  id: string;
  createdAt: number;
  imageDataUrl: string;
  width: number;
  height: number;
  label: string;
  meta: GenerationMeta;
  parentId?: string;
}

export interface AnnotationShape {
  type: "brush" | "rect" | "lasso";
  points: number[];
  strokeWidth?: number;
}

export interface BaseImageInfo {
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
}

export interface SessionState {
  baseImage?: BaseImageInfo;
  instructions: string;
  style: string;
  palette: string;
  lighting: string;
  referenceImages: ReferenceImageInput[];
  versions: Version[];
  currentIndex: number;
}

export interface ApiImagePayload {
  mimeType: string;
  base64: string;
}
