"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";

import ControlsPanel from "@/components/ControlsPanel";
import Toolbar from "@/components/Toolbar";
import AnnotationPopover from "@/components/AnnotationPopover";
import HistoryStrip from "@/components/HistoryStrip";
import ExportDialog from "@/components/ExportDialog";
import StatusBanner from "@/components/StatusBanner";

import { initialSessionState, sessionReducer } from "@/lib/sessionReducer";
import { loadSession, saveSession } from "@/lib/storage";
import { SessionExpiredError, postJson } from "@/lib/fetchClient";
import { dataUrlToBase64, getImageDimensions, prepareImageFile } from "@/lib/imageUtils";
import { rasterizeHighlightedImage, rasterizeMask } from "@/lib/maskUtils";
import {
  buildFluxCorrectionPrompt,
  buildGeminiCorrectionPrompt,
  buildGenerationPrompt,
  HIGH_RES_REPRODUCTION_PROMPT,
} from "@/lib/promptBuilder";
import { downloadBase64File } from "@/lib/download";
import { AnnotationShape, ApiImagePayload, ImageSource, ToolMode, Version } from "@/types";

const CanvasStage = dynamic(() => import("@/components/CanvasStage"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm text-neutral-400">
      Carregando canvas…
    </div>
  ),
});

interface GenerateResponse {
  image: string;
  mimeType: string;
}
interface ExportResponse {
  image: string;
  mimeType: string;
  widthPx: number;
  heightPx: number;
  dpi: number;
}

function countLabelsStartingWith(versions: Version[], prefix: string): number {
  return versions.filter((v) => v.label.startsWith(prefix)).length;
}

export default function Home() {
  const router = useRouter();
  const [state, dispatch] = useReducer(sessionReducer, initialSessionState);
  const hydratedRef = useRef(false);

  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const [tool, setTool] = useState<ToolMode>("brush");
  const [brushSize, setBrushSize] = useState(40);
  const [zoom, setZoom] = useState(1);
  const [fitToken, setFitToken] = useState(0);
  const [draftMode, setDraftMode] = useState(false);

  const [pendingShape, setPendingShape] = useState<AnnotationShape | null>(null);
  const [pendingAnchor, setPendingAnchor] = useState<{ x: number; y: number } | null>(null);

  // No celular o painel de controles é uma gaveta; começa aberto para o usuário
  // ver a Etapa 1. No desktop essa flag é ignorada (o painel é sempre visível).
  const [panelOpen, setPanelOpen] = useState(true);

  const [exportOpen, setExportOpen] = useState(false);
  const [isRenderingHighRes, setIsRenderingHighRes] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const [canvasWrapSize, setCanvasWrapSize] = useState({ width: 0, height: 0 });

  // Hidrata a sessão salva ao montar
  useEffect(() => {
    const saved = loadSession();
    if (saved) dispatch({ type: "HYDRATE", state: saved });
    hydratedRef.current = true;
  }, []);

  // Persiste no localStorage a cada geração (mudança nas versões)
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveSession(state);
  }, [state]);

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setCanvasWrapSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    setCanvasWrapSize({ width: el.clientWidth, height: el.clientHeight });
    return () => observer.disconnect();
  }, []);

  const currentVersion: Version | undefined = state.versions[state.currentIndex];

  /**
   * Sessão expirada tira o usuário da tela; qualquer outro erro vira mensagem
   * legível no topo. O trabalho já foi salvo antes da chamada, então nada se perde.
   */
  const reportError = (err: unknown, fallback: string) => {
    if (err instanceof SessionExpiredError) {
      saveSession(state);
      router.replace("/login");
      router.refresh();
      return;
    }
    setError(err instanceof Error ? err.message : fallback);
  };

  const startLoading = (message: string) => {
    setError(null);
    setLoadingMessage(message);
    setLoading(true);
    saveSession(state); // nunca perder trabalho: salva antes de qualquer chamada
  };
  const stopLoading = () => {
    setLoading(false);
    setLoadingMessage(undefined);
  };

  // --- Etapa 1: imagem base -------------------------------------------------
  async function handleBaseImageFile(file: File) {
    try {
      setError(null);
      const loaded = await prepareImageFile(file);
      dispatch({
        type: "SET_BASE_IMAGE",
        baseImage: { dataUrl: loaded.dataUrl, mimeType: loaded.mimeType, width: loaded.width, height: loaded.height },
      });
      dispatch({
        type: "ADD_VERSION",
        version: {
          id: uuidv4(),
          createdAt: Date.now(),
          imageDataUrl: loaded.dataUrl,
          width: loaded.width,
          height: loaded.height,
          label: "Imagem original",
          meta: { prompt: "", resolution: "2K", source: "upload" as ImageSource },
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar a imagem.");
    }
  }

  // --- Etapa 3: imagens de referência ---------------------------------------
  async function handleAddReference(file: File) {
    try {
      setError(null);
      const loaded = await prepareImageFile(file);
      dispatch({
        type: "ADD_REFERENCE",
        ref: { id: uuidv4(), dataUrl: loaded.dataUrl, mimeType: loaded.mimeType, label: "", placement: "" },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar a imagem de referência.");
    }
  }

  async function handleReplaceReferenceImage(id: string, file: File) {
    try {
      setError(null);
      const loaded = await prepareImageFile(file);
      dispatch({ type: "UPDATE_REFERENCE", id, patch: { dataUrl: loaded.dataUrl, mimeType: loaded.mimeType } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar a imagem de referência.");
    }
  }

  // --- Etapa 4: gerar --------------------------------------------------------
  async function handleGenerate() {
    if (!currentVersion) return;
    // No celular, revela o canvas para o usuário acompanhar o resultado.
    setPanelOpen(false);
    startLoading("Gerando redesenho em 2K…");
    try {
      const prompt = buildGenerationPrompt({
        instructions: state.instructions,
        style: state.style,
        palette: state.palette,
        lighting: state.lighting,
        referenceImages: state.referenceImages,
      });

      const images: ApiImagePayload[] = [
        dataUrlToBase64(currentVersion.imageDataUrl),
        ...state.referenceImages.map((r) => dataUrlToBase64(r.dataUrl)),
      ];

      const resp = await postJson<GenerateResponse>("/api/generate", {
        images,
        prompt,
        resolution: "2K",
        draft: draftMode,
      });

      const dataUrl = `data:${resp.mimeType};base64,${resp.image}`;
      const dims = await getImageDimensions(dataUrl);
      const count = countLabelsStartingWith(state.versions, "Geração") + 1;

      dispatch({
        type: "ADD_VERSION",
        version: {
          id: uuidv4(),
          createdAt: Date.now(),
          imageDataUrl: dataUrl,
          width: dims.width,
          height: dims.height,
          label: `Geração ${count}`,
          meta: {
            prompt,
            style: state.style,
            palette: state.palette,
            lighting: state.lighting,
            resolution: "2K",
            source: "gemini",
          },
          parentId: currentVersion.id,
        },
      });
    } catch (err) {
      reportError(err, "Erro desconhecido ao gerar o redesenho.");
    } finally {
      stopLoading();
    }
  }

  // --- Correção por marcação --------------------------------------------------
  function handleShapeComplete(shape: AnnotationShape, anchor: { x: number; y: number }) {
    setPendingShape(shape);
    setPendingAnchor(anchor);
  }

  function handleAnnotationCancel() {
    setPendingShape(null);
    setPendingAnchor(null);
  }

  async function handleAnnotationApply(promptText: string, referenceFile: File | null) {
    if (!pendingShape || !currentVersion) return;
    startLoading(referenceFile ? "Aplicando correção com o Gemini…" : "Aplicando correção com o Flux Fill…");
    try {
      const { width, height } = currentVersion;
      let newDataUrl: string;
      let source: ImageSource;
      let finalPrompt: string;

      if (referenceFile) {
        const refLoaded = await prepareImageFile(referenceFile);
        const highlighted = await rasterizeHighlightedImage(currentVersion.imageDataUrl, pendingShape, width, height);
        finalPrompt = buildGeminiCorrectionPrompt(promptText);
        const images: ApiImagePayload[] = [dataUrlToBase64(highlighted), dataUrlToBase64(refLoaded.dataUrl)];
        const resp = await postJson<GenerateResponse>("/api/generate", {
          images,
          prompt: finalPrompt,
          resolution: "2K",
        });
        newDataUrl = `data:${resp.mimeType};base64,${resp.image}`;
        source = "gemini";
      } else {
        const maskDataUrl = rasterizeMask(pendingShape, width, height);
        const { base64: imageBase64 } = dataUrlToBase64(currentVersion.imageDataUrl);
        const { base64: maskBase64 } = dataUrlToBase64(maskDataUrl);
        finalPrompt = buildFluxCorrectionPrompt(promptText);
        const resp = await postJson<GenerateResponse>("/api/inpaint", {
          image: imageBase64,
          mask: maskBase64,
          prompt: finalPrompt,
        });
        newDataUrl = `data:${resp.mimeType};base64,${resp.image}`;
        source = "flux";
      }

      const dims = await getImageDimensions(newDataUrl);
      const count = countLabelsStartingWith(state.versions, "Correção") + 1;

      dispatch({
        type: "ADD_VERSION",
        version: {
          id: uuidv4(),
          createdAt: Date.now(),
          imageDataUrl: newDataUrl,
          width: dims.width,
          height: dims.height,
          label: `Correção ${count}`,
          meta: { prompt: finalPrompt, resolution: "2K", source },
          parentId: currentVersion.id,
        },
      });

      setPendingShape(null);
      setPendingAnchor(null);
    } catch (err) {
      reportError(err, "Erro desconhecido ao aplicar a correção.");
    } finally {
      stopLoading();
    }
  }

  // --- Histórico ---------------------------------------------------------------
  function handleSelectVersion(index: number) {
    setPendingShape(null);
    setPendingAnchor(null);
    dispatch({ type: "SET_CURRENT_INDEX", index });
  }
  function handleUndo() {
    setPendingShape(null);
    setPendingAnchor(null);
    dispatch({ type: "UNDO" });
  }
  function handleRedo() {
    setPendingShape(null);
    setPendingAnchor(null);
    dispatch({ type: "REDO" });
  }

  // --- Exportação -----------------------------------------------------------
  async function handleRenderHighRes() {
    if (!currentVersion) return;
    setError(null);
    setIsRenderingHighRes(true);
    saveSession(state);
    try {
      const image = dataUrlToBase64(currentVersion.imageDataUrl);
      const resp = await postJson<GenerateResponse>("/api/generate", {
        images: [image],
        prompt: HIGH_RES_REPRODUCTION_PROMPT,
        resolution: "4K",
      });
      const dataUrl = `data:${resp.mimeType};base64,${resp.image}`;
      const dims = await getImageDimensions(dataUrl);
      dispatch({
        type: "ADD_VERSION",
        version: {
          id: uuidv4(),
          createdAt: Date.now(),
          imageDataUrl: dataUrl,
          width: dims.width,
          height: dims.height,
          label: "Renderização 4K",
          meta: { prompt: HIGH_RES_REPRODUCTION_PROMPT, resolution: "4K", source: "gemini" },
          parentId: currentVersion.id,
        },
      });
    } catch (err) {
      reportError(err, "Erro desconhecido ao renderizar em alta resolução.");
    } finally {
      setIsRenderingHighRes(false);
    }
  }

  async function handleDownload(opts: { widthCm: number; dpi: number; format: "png" | "jpeg" }) {
    if (!currentVersion) return;
    setError(null);
    setIsExporting(true);
    saveSession(state);
    try {
      const { base64 } = dataUrlToBase64(currentVersion.imageDataUrl);
      const resp = await postJson<ExportResponse>("/api/export", {
        imageBase64: base64,
        format: opts.format,
        widthCm: opts.widthCm,
        dpi: opts.dpi,
      });
      const ext = opts.format === "jpeg" ? "jpg" : "png";
      downloadBase64File(resp.image, resp.mimeType, `redesign-interior-${Date.now()}.${ext}`);
    } catch (err) {
      reportError(err, "Erro desconhecido ao exportar o arquivo.");
    } finally {
      setIsExporting(false);
    }
  }

  async function handleLogout() {
    // O trabalho fica salvo no localStorage e volta quando o usuário logar de novo.
    saveSession(state);
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch {
      // Mesmo sem resposta do servidor, leva o usuário para a tela de login.
    }
    router.replace("/login");
    router.refresh();
  }

  const canGenerate = useMemo(() => !!currentVersion && !loading, [currentVersion, loading]);
  const canExport = useMemo(() => !!currentVersion && !loading, [currentVersion, loading]);

  return (
    // h-dvh (não h-screen) para a barra de endereço do navegador móvel não cortar a interface.
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-white text-neutral-900">
      <StatusBanner loading={loading} loadingMessage={loadingMessage} error={error} onDismissError={() => setError(null)} />

      <div className="flex min-h-0 flex-1">
        {/* No celular o painel vira uma gaveta sobreposta; no desktop é a coluna fixa da esquerda. */}
        <div
          className={`${
            panelOpen ? "flex" : "hidden"
          } absolute inset-0 z-20 bg-white md:static md:z-auto md:flex md:w-auto md:bg-transparent`}
        >
          <ControlsPanel
          baseImage={state.baseImage}
          onBaseImageFile={handleBaseImageFile}
          instructions={state.instructions}
          onInstructionsChange={(v) => dispatch({ type: "SET_INSTRUCTIONS", value: v })}
          style={state.style}
          onStyleChange={(v) => dispatch({ type: "SET_STYLE", value: v })}
          palette={state.palette}
          onPaletteChange={(v) => dispatch({ type: "SET_PALETTE", value: v })}
          lighting={state.lighting}
          onLightingChange={(v) => dispatch({ type: "SET_LIGHTING", value: v })}
          referenceImages={state.referenceImages}
          onAddReference={handleAddReference}
          onReplaceReferenceImage={handleReplaceReferenceImage}
          onUpdateReference={(id, patch) => dispatch({ type: "UPDATE_REFERENCE", id, patch })}
          onRemoveReference={(id) => dispatch({ type: "REMOVE_REFERENCE", id })}
          draftMode={draftMode}
          onDraftModeChange={setDraftMode}
          canGenerate={canGenerate}
          isGenerating={loading}
          onGenerate={handleGenerate}
            canExport={canExport}
            onOpenExport={() => setExportOpen(true)}
            onCloseMobilePanel={() => setPanelOpen(false)}
            onLogout={handleLogout}
          />
        </div>

        <main className="flex min-h-0 flex-1 flex-col">
          <Toolbar
            tool={tool}
            onToolChange={setTool}
            brushSize={brushSize}
            onBrushSizeChange={setBrushSize}
            zoom={zoom}
            onFitToScreen={() => setFitToken((t) => t + 1)}
            disabled={!currentVersion || loading}
            onOpenMobilePanel={() => setPanelOpen(true)}
          />

          <div ref={canvasWrapRef} className="relative min-h-0 flex-1">
            {currentVersion ? (
              <CanvasStage
                imageDataUrl={currentVersion.imageDataUrl}
                imageWidth={currentVersion.width}
                imageHeight={currentVersion.height}
                tool={tool}
                brushSize={brushSize}
                disabled={loading}
                pendingShape={pendingShape}
                fitToken={fitToken}
                onShapeComplete={handleShapeComplete}
                onZoomChange={setZoom}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-neutral-400">
                Envie uma imagem base para começar (Etapa 1, à esquerda).
              </div>
            )}

            {pendingShape && pendingAnchor && (
              <AnnotationPopover
                x={pendingAnchor.x}
                y={pendingAnchor.y}
                containerWidth={canvasWrapSize.width}
                containerHeight={canvasWrapSize.height}
                onApply={handleAnnotationApply}
                onCancel={handleAnnotationCancel}
              />
            )}
          </div>

          <HistoryStrip
            versions={state.versions}
            currentIndex={state.currentIndex}
            onSelect={handleSelectVersion}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />
        </main>
      </div>

      {currentVersion && (
        <ExportDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          currentVersion={currentVersion}
          onRenderHighRes={handleRenderHighRes}
          isRenderingHighRes={isRenderingHighRes}
          onDownload={handleDownload}
          isExporting={isExporting}
        />
      )}
    </div>
  );
}
