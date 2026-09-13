import { BaseImageInfo, ReferenceImageInput, SessionState, Version } from "@/types";

export const initialSessionState: SessionState = {
  baseImage: undefined,
  instructions: "",
  style: "",
  palette: "",
  lighting: "",
  referenceImages: [],
  versions: [],
  currentIndex: -1,
};

export type SessionAction =
  | { type: "HYDRATE"; state: SessionState }
  | { type: "SET_BASE_IMAGE"; baseImage: BaseImageInfo }
  | { type: "SET_INSTRUCTIONS"; value: string }
  | { type: "SET_STYLE"; value: string }
  | { type: "SET_PALETTE"; value: string }
  | { type: "SET_LIGHTING"; value: string }
  | { type: "ADD_REFERENCE"; ref: ReferenceImageInput }
  | { type: "UPDATE_REFERENCE"; id: string; patch: Partial<ReferenceImageInput> }
  | { type: "REMOVE_REFERENCE"; id: string }
  | { type: "ADD_VERSION"; version: Version }
  | { type: "SET_CURRENT_INDEX"; index: number }
  | { type: "UNDO" }
  | { type: "REDO" }
  | { type: "RESET" };

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case "HYDRATE":
      return action.state;

    case "SET_BASE_IMAGE":
      return { ...state, baseImage: action.baseImage };

    case "SET_INSTRUCTIONS":
      return { ...state, instructions: action.value };

    case "SET_STYLE":
      return { ...state, style: action.value };

    case "SET_PALETTE":
      return { ...state, palette: action.value };

    case "SET_LIGHTING":
      return { ...state, lighting: action.value };

    case "ADD_REFERENCE":
      return { ...state, referenceImages: [...state.referenceImages, action.ref] };

    case "UPDATE_REFERENCE":
      return {
        ...state,
        referenceImages: state.referenceImages.map((r) =>
          r.id === action.id ? { ...r, ...action.patch } : r
        ),
      };

    case "REMOVE_REFERENCE":
      return { ...state, referenceImages: state.referenceImages.filter((r) => r.id !== action.id) };

    case "ADD_VERSION": {
      // Se o usuário desfez e gera uma nova versão, o histórico futuro é substituído
      // (comportamento padrão de undo/redo), nunca sobrescrevendo versões passadas.
      const base = state.versions.slice(0, state.currentIndex + 1);
      const versions = [...base, action.version];
      return { ...state, versions, currentIndex: versions.length - 1 };
    }

    case "SET_CURRENT_INDEX":
      if (action.index < 0 || action.index >= state.versions.length) return state;
      return { ...state, currentIndex: action.index };

    case "UNDO":
      return { ...state, currentIndex: Math.max(0, state.currentIndex - 1) };

    case "REDO":
      return { ...state, currentIndex: Math.min(state.versions.length - 1, state.currentIndex + 1) };

    case "RESET":
      return initialSessionState;

    default:
      return state;
  }
}
