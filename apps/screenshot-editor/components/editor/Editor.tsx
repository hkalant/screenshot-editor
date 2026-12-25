"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import sample from "@/assets/samples/sample-screenshot.jpg";
import { useAutosave } from "@/lib/hooks/useAutosave";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { useKeepBackspace } from "@/lib/hooks/useKeepBackspace";
import { useShortcuts } from "@/lib/hooks/useShortcuts";
import { useTheme } from "@/lib/hooks/useTheme";
import { useWindowFileDrop } from "@/lib/hooks/useWindowFileDrop";
import { useWindowPaste } from "@/lib/hooks/useWindowPaste";
import { ACCEPT_ATTR, IMAGE_MESSAGES, pickImageFile } from "@/lib/image/accept";
import { ingestFile, ingestSample } from "@/lib/image/ingest";
import { isProjectFile } from "@/lib/persist/project";
import { openProjectFile } from "@/lib/persist/projectActions";
import { useEditorStore } from "@/lib/store/editor";
import { cn } from "@/lib/utils";
import { CanvasViewport } from "./canvas/CanvasViewport";
import { DropOverlay } from "./DropOverlay";
import { MobileBar } from "./MobileBar";
import { isPhone } from "@/lib/isPhone";
import { MobilePanel } from "./MobilePanel";
import { MobileTabs } from "./MobileTabs";
import { Notice } from "./Notice";
import { ToolRail } from "./ToolRail";
import { Tooltips } from "./Tooltips";
import { TopBar } from "./TopBar";
import { Tour } from "./tour/Tour";
import { ChangelogDialog } from "./ChangelogDialog";
import { ClearAutosaveDialog } from "./ClearAutosaveDialog";
import { SaveNameDialog } from "./SaveNameDialog";
import { VideoDialog } from "./VideoDialog";

/** A project file opens as a project; anything else is taken as a screenshot. */
function openFile(file: File) {
  if (isProjectFile(file)) void openProjectFile(file);
  else void ingestFile(file);
}

function handleIncomingFiles(files: File[]) {
  // The first usable file wins; otherwise the first file explains what went wrong.
  const file = pickImageFile(files) ?? files[0];
  if (file) openFile(file);
  else useEditorStore.getState().showError(IMAGE_MESSAGES.dropHint);
}

// Long enough for the last pane's fade-in to finish.
const INTRO_MS = 600;

export default function Editor() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { isDragging } = useWindowFileDrop(handleIncomingFiles);
  useWindowPaste(handleIncomingFiles);

  const openFilePicker = useCallback(() => fileInputRef.current?.click(), []);
  const loadSample = useCallback(() => void ingestSample(sample.src), []);
  useShortcuts({ onOpen: openFilePicker });
  useKeepBackspace();
  useAutosave();

  const desktop = useMediaQuery(DESKTOP_QUERY);
  // The editor only renders on the client, so the device is known up front.
  const [phone] = useState(isPhone);
  // The first appearance's fade-in (see globals.css), then never again.
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), INTRO_MS);
    return () => clearTimeout(timer);
  }, []);
  // Here rather than in the theme toggle, which the mobile layout doesn't
  // show: the theme keeps following the system in both layouts.
  useTheme();

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // so picking the same file again still fires change
    if (file) openFile(file);
  };

  // One layout or the other, never both, so no control or test id appears
  // twice. The canvas keeps its place in the tree in both, so crossing the
  // breakpoint doesn't remount the stage.
  return (
    <div
      data-intro={intro || undefined}
      className={cn(
        // Colour, font and scheme here as well as on body, which a host page
        // (such as the artifact preview) may style over.
        "flex h-dvh flex-col overflow-hidden font-sans text-foreground scheme-light dark:scheme-dark",
        // Desktop: flat panes on a plain ground, kept clear of
        // side notches.
        desktop
          ? "gap-2 ground py-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]"
          : "bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]",
      )}
    >
      {phone && (
        <p
          role="status"
          data-testid="desktop-notice"
          className="shrink-0 bg-[#C70540] px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-center text-xs font-medium text-white"
        >
          Screenshot Editor is best viewed on desktop
        </p>
      )}
      {/* Desktop: the sidebar runs the full height, with the top bar
          beside it over the canvas. */}
      <div className={cn("flex min-h-0 flex-1", desktop && "gap-2")}>
        {desktop && <ToolRail />}
        <div className={cn("flex min-w-0 flex-1 flex-col", desktop && "gap-2")}>
          {desktop ? (
            <TopBar onReplace={openFilePicker} />
          ) : (
            <MobileBar onReplace={openFilePicker} />
          )}
          <div className="flex min-h-0 flex-1 flex-col">
            <main
              className={cn(
                "relative min-h-0 min-w-0 flex-1",
                desktop ? "canvas-surround" : "bg-workspace",
              )}
              aria-label="Canvas"
              data-pane="canvas"
            >
              <CanvasViewport onUpload={openFilePicker} onSample={loadSample} />
              {isDragging && <DropOverlay />}
              {desktop && <Notice inCanvas />}
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT_ATTR}
                className="sr-only"
                tabIndex={-1}
                aria-label="Upload image"
                data-testid="file-input"
                onChange={onFileChange}
              />
            </main>
            {!desktop && <MobilePanel />}
          </div>
        </div>
      </div>
      {!desktop && <MobileTabs />}
      {!desktop && <Notice inCanvas={false} />}
      <Tooltips />
      <Tour enabled={desktop && !phone} />
      <VideoDialog />
      <ChangelogDialog />
      <SaveNameDialog />
      <ClearAutosaveDialog />
    </div>
  );
}
