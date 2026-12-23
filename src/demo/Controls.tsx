// The demo's controls and results, shared by the 3D board (in the HUD panel or bottom sheet) and
// the simple 2D board. Every result shown here is exactly what the browser model returned.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { portfolio } from "../content/portfolio.ts";
import { ROOT } from "../route.ts";
import { prefersReducedMotion } from "../store.ts";
import {
  loadImage,
  loadModel,
  powerOff,
  powerOn,
  runSample,
  sampleById,
  sampleUrl,
} from "./actions.ts";
import { screenText, shownFaces, useDemo, type DemoResult } from "./state.ts";
import type { CamProblem } from "./state.ts";
import { H, HeadingLevel } from "./heading.tsx";
import "./demo.css";

const Steps = lazy(() => import("./Steps.tsx"));
const Tiny = lazy(() => import("./Tiny.tsx"));
const camera = () => import("./camera.ts");

const D = portfolio.faceDemo;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const ms = (x: number) => (x < 10 ? x.toFixed(1) : Math.round(x).toString());

export function Disclaimer() {
  return (
    <p className="fd-note" role="note">
      {D.disclaimer}
    </p>
  );
}

/** Turn buttons for keyboard and screen reader users (the 3D board can also be dragged). */
function TurnControls() {
  const set = useDemo((s) => s.set);
  const turn = (by: number) => set({ turn: useDemo.getState().turn + by });
  return (
    <div className="fd-row" role="group" aria-label="Turn the board">
      <button className="fd-btn" onClick={() => turn(-Math.PI / 4)}>
        Turn left
      </button>
      <button className="fd-btn" onClick={() => turn(Math.PI / 4)}>
        Turn right
      </button>
      <button className="fd-btn" onClick={() => turn(Math.PI)}>
        Show the back
      </button>
      <button className="fd-btn" onClick={() => set({ turn: 0 })}>
        Reset
      </button>
    </div>
  );
}

function Parts() {
  const part = useDemo((s) => s.part);
  const setPart = useDemo((s) => s.setPart);
  const info = D.parts.find((p) => p.id === part);
  return (
    <div className="fd-block">
      <H>Board parts</H>
      <p className="fd-small">Tap a part on the board, or choose one here.</p>
      <div className="fd-chips" role="group" aria-label="Board parts">
        {D.parts.map((p) => (
          <button
            key={p.id}
            className={"fd-chip" + (p.id === part ? " is-on" : "")}
            aria-pressed={p.id === part}
            onClick={() => setPart(p.id === part ? null : p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>
      {info && (
        <div className="fd-part" aria-live="polite">
          <p className="fd-part__name">{info.name}</p>
          <p>{info.text}</p>
          {info.how && (
            <p className="fd-how">
              <span className="fd-how__label">How it works</span> {info.how}
              {info.source && (
                <span className="fd-src"> Source: {info.source}.</span>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Boxes and points over an image or the live video. The front camera is shown mirrored. */
function Overlay({ result, mirror }: { result: DemoResult; mirror: boolean }) {
  const threshold = useDemo((s) => s.threshold);
  const faces = shownFaces(result, threshold);
  const W = result.width;
  const fx = (x: number, w = 0) => (mirror ? W - x - w : x);
  return (
    <svg
      viewBox={`0 0 ${W} ${result.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {faces.map((f, i) => (
        <g key={i}>
          <rect
            x={fx(f.x, f.w)}
            y={f.y}
            width={f.w}
            height={f.h}
            className="fd-box"
            style={{ strokeWidth: Math.max(2, W / 220) }}
          />
          {f.points.map((p, j) => (
            <circle
              key={j}
              cx={fx(p.x)}
              cy={p.y}
              r={Math.max(2, W / 260)}
              className="fd-point"
            />
          ))}
          <text
            x={fx(f.x, f.w) + 4}
            y={Math.max(f.y - 6, 14)}
            className="fd-boxlabel"
            style={{ fontSize: Math.max(14, W / 34) }}
          >
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Answer({ result }: { result: DemoResult }) {
  const threshold = useDemo((s) => s.threshold);
  const view = useDemo((s) => s.view);
  const faces = shownFaces(result, threshold);
  return (
    <>
      <p className="fd-answer">
        {faces.length === 0
          ? "The browser model found no face."
          : `The browser model found ${faces.length === 1 ? "one face" : `${faces.length} faces`}.`}
      </p>
      {faces.length > 0 && (
        <ol className="fd-faces">
          {faces.map((f, i) => (
            <li key={i}>
              Face {i + 1}: confidence {pct(f.score)}
              {view === "engineer" &&
                ` (score ${f.score.toFixed(3)}; box x ${Math.round(f.x)}, y ${Math.round(f.y)}, ${Math.round(f.w)} × ${Math.round(f.h)} px; ${f.points.length} points)`}
            </li>
          ))}
        </ol>
      )}
      {view === "engineer" && (
        <p className="fd-small">
          Candidates the model reported at {pct(D.settings.floor)} or higher:{" "}
          {result.faces.length}
          {result.faces.length
            ? ` (scores ${result.faces.map((f) => f.score.toFixed(3)).join(", ")})`
            : ""}
          . Image size {result.width} × {result.height} px.
        </p>
      )}
    </>
  );
}

function Measured({ result, live }: { result: DemoResult; live: boolean }) {
  const rate = useDemo((s) => s.camRate);
  const view = useDemo((s) => s.view);
  return (
    <p className="fd-measured">
      <span className="fd-tag fd-tag--real">Measured in your browser</span>{" "}
      {live
        ? `${ms(result.ms)} ms per check, about ${rate} checks per second.`
        : `${ms(result.ms)} ms for the browser model to analyze this image.`}
      {view === "engineer" &&
        (live
          ? " Checks slow down on phones and slow devices to keep the page smooth."
          : " The first image includes start-up work, so it is usually slower.")}
    </p>
  );
}

/** The visitor's camera, live. The video goes to the model in memory and nowhere else. */
function LiveView({ onSteps }: { onSteps: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const result = useDemo((s) =>
    s.result?.source === "camera" ? s.result : null,
  );
  const facing = useDemo((s) => s.camFacing);
  const cam = useDemo((s) => s.cam);
  useEffect(() => {
    let v: HTMLVideoElement | null = null;
    void camera().then((c) => {
      v = c.cameraVideo();
      box.current?.prepend(v);
    });
    return () => v?.remove();
  }, []);
  const mirror = facing === "user";
  return (
    <>
      <div
        ref={box}
        className={"fd-photo fd-live" + (mirror ? " is-mirrored" : "")}
      >
        {result && <Overlay result={result} mirror={mirror} />}
      </div>
      <p className="fd-small">
        Live camera{mirror ? ", shown mirrored" : ""}. Your video stays on this
        device: nothing is uploaded, recorded or saved, and nobody is
        identified.
      </p>
      <div className="fd-row">
        <button
          className="fd-btn fd-btn--stop"
          onClick={() => void camera().then((c) => c.stopCamera())}
        >
          Stop camera
        </button>
      </div>
      {cam === "starting" && <p>Starting the camera…</p>}
      {result && (
        <>
          <Answer result={result} />
          <Measured result={result} live />
          <button className="fd-btn" onClick={onSteps}>
            Show the steps for this frame
          </button>
        </>
      )}
    </>
  );
}

const PROBLEM: Record<CamProblem, string> = {
  denied:
    "Camera access was not allowed, so the demo is back on the sample images. To try again, allow the camera for this site in your browser settings.",
  missing:
    "No camera was found on this device, so the demo is back on the sample images.",
  busy: "The camera is being used by another app or tab, so the demo is back on the sample images. Close the other app and try again.",
  insecure:
    "This browser only allows the camera on a secure (https) page, so the demo is back on the sample images.",
  failed:
    "The camera could not start, so the demo is back on the sample images.",
};

function CameraControls() {
  const power = useDemo((s) => s.power);
  const load = useDemo((s) => s.load);
  const cam = useDemo((s) => s.cam);
  const facing = useDemo((s) => s.camFacing);
  const choice = useDemo((s) => s.camChoice);
  const problem = useDemo((s) => s.camProblem);
  const ready = power === "ready" && load === "ready";
  return (
    <div className="fd-block">
      <div className="fd-camrow">
        {cam === "off" ? (
          <button
            className="fd-btn"
            disabled={!ready}
            onClick={() => void camera().then((c) => c.startCamera())}
          >
            Use my camera
          </button>
        ) : (
          <button
            className="fd-btn fd-btn--stop"
            onClick={() => void camera().then((c) => c.stopCamera())}
          >
            Stop camera
          </button>
        )}
        <span className="fd-small">Your video stays on this device.</span>
      </div>
      {cam !== "off" && choice && (
        <div className="fd-row" role="group" aria-label="Which camera">
          {(["user", "environment"] as const).map((f) => (
            <button
              key={f}
              className={"fd-chip" + (facing === f ? " is-on" : "")}
              aria-pressed={facing === f}
              onClick={() =>
                facing !== f && void camera().then((c) => c.startCamera(f))
              }
            >
              {f === "user" ? "Front camera" : "Rear camera"}
            </button>
          ))}
        </div>
      )}
      {problem && (
        <p className="fd-error" role="alert">
          {PROBLEM[problem]}
        </p>
      )}
    </div>
  );
}

function Settings() {
  const threshold = useDemo((s) => s.threshold);
  const view = useDemo((s) => s.view);
  const set = useDemo((s) => s.set);
  return (
    <div className="fd-block fd-settings">
      <label className="fd-slider">
        <span>
          Minimum confidence: <strong>{pct(threshold)}</strong>
        </span>
        <input
          type="range"
          min={D.settings.floor}
          max={0.95}
          step={0.05}
          value={threshold}
          onChange={(e) => set({ threshold: Number(e.target.value) })}
          aria-valuetext={pct(threshold)}
        />
      </label>
      <p className="fd-small">
        The board says “Face detected” only for faces at or above this score.
      </p>
      <div className="fd-row" role="group" aria-label="Explanation level">
        {(["simple", "engineer"] as const).map((v) => (
          <button
            key={v}
            className={"fd-chip" + (view === v ? " is-on" : "")}
            aria-pressed={view === v}
            onClick={() => set({ view: v })}
          >
            {v === "simple" ? "Simple" : "Engineer"}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The model's real output, kept apart from the board: the image, boxes, scores and timing. */
function BrowserResult() {
  const box = useRef<HTMLElement>(null);
  const result = useDemo((s) =>
    s.result?.source === "camera" ? null : s.result,
  );
  const status = useDemo((s) => s.status);
  const error = useDemo((s) => s.error);
  const sampleId = useDemo((s) => s.sample);
  const cam = useDemo((s) => s.cam);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [tiny, setTiny] = useState(false);
  // A camera frame kept in memory only while the visitor looks at its steps.
  const [frame, setFrame] = useState<{
    canvas: HTMLCanvasElement;
    result: DemoResult;
  } | null>(null);
  const [stepsOpen, setStepsOpen] = useState(false);
  useEffect(() => {
    setImg(null);
    setTiny(false);
    if (sampleId) void loadImage(sampleUrl(sampleById(sampleId))).then(setImg);
  }, [sampleId]);
  useEffect(() => {
    if (cam === "off") setFrame(null);
  }, [cam]);
  // Bring the answer into view in the panel or sheet once it arrives.
  useEffect(() => {
    if (result)
      box.current?.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
  }, [result]);
  const steps = async () => {
    const c = await camera();
    const canvas = c.grabFrame();
    if (!canvas) return;
    const { detectFaces } = await import("./detector.ts");
    const { faces, ms } = await detectFaces(canvas);
    setFrame({
      canvas,
      result: {
        source: "camera",
        faces,
        width: canvas.width,
        height: canvas.height,
        ms,
      },
    });
    setStepsOpen(true);
  };
  if (cam !== "off")
    return (
      <section ref={box} className="fd-result" aria-labelledby="fd-result-h">
        <H id="fd-result-h">Browser result</H>
        <LiveView onSteps={steps} />
        {frame && stepsOpen && (
          <Suspense fallback={null}>
            <p className="fd-small">
              Steps for a frame from your camera. It stays in this page’s memory
              and is discarded when you stop the camera.
            </p>
            <Steps src={frame.canvas} result={frame.result} />
          </Suspense>
        )}
      </section>
    );
  if (!sampleId) return null;
  const s = sampleById(sampleId);
  return (
    <section ref={box} className="fd-result" aria-labelledby="fd-result-h">
      <H id="fd-result-h">Browser result</H>
      <div className="fd-photo">
        <img
          src={sampleUrl(s)}
          alt={s.alt}
          width={result?.width}
          height={result?.height}
        />
        {result && <Overlay result={result} mirror={false} />}
      </div>
      <p className="fd-small">What the photo shows: {s.shows}</p>
      {s.note && <p className="fd-small">{s.note}</p>}
      {status === "running" && <p>Analyzing…</p>}
      {status === "error" && <p className="fd-error">{error}</p>}
      {status === "done" && result && (
        <>
          <Answer result={result} />
          <Measured result={result} live={false} />
          <div className="fd-row">
            <button
              className="fd-btn"
              aria-expanded={tiny}
              onClick={() => setTiny(!tiny)}
            >
              {tiny ? "Hide the tiny version" : "See a tiny version"}
            </button>
          </div>
          {tiny && img && (
            <Suspense fallback={null}>
              <Tiny src={img} />
            </Suspense>
          )}
          {img && (
            <Suspense fallback={null}>
              <Steps key={sampleId} src={img} result={result} />
            </Suspense>
          )}
        </>
      )}
      <p className="fd-small">
        Model: {D.model.name} by {D.model.by}, running in your browser.
        Confidence is the model’s own score. It only says where it thinks a face
        is; it does not recognize who anyone is or guess anything about them.
      </p>
    </section>
  );
}

function ModelLoad() {
  const power = useDemo((s) => s.power);
  const load = useDemo((s) => s.load);
  const progress = useDemo((s) => s.loadProgress);
  if (power === "off")
    return (
      <p className="fd-small">
        Powering on downloads the browser model and its runtime, about{" "}
        {D.download.mb} MB, from this site.
      </p>
    );
  if (load === "loading")
    return (
      <div className="fd-load">
        <p>Loading the browser model: {pct(progress)}</p>
        <div
          className="fd-bar"
          role="progressbar"
          aria-label="Loading the browser model"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <span style={{ width: pct(progress) }} />
        </div>
      </div>
    );
  if (load === "error")
    return (
      <div className="fd-load" role="alert">
        <p className="fd-error">
          The browser model did not load. Check your connection, then try again.
        </p>
        <button className="fd-btn fd-btn--primary" onClick={loadModel}>
          Try again
        </button>
      </div>
    );
  return null;
}

export default function Controls({
  turn = false,
  level = 3,
  hint,
}: {
  turn?: boolean;
  level?: number;
  /** A short how-to line shown just below the pinned disclaimer, so the disclaimer never covers it. */
  hint?: string;
}) {
  const power = useDemo((s) => s.power);
  const load = useDemo((s) => s.load);
  const status = useDemo((s) => s.status);
  const sample = useDemo((s) => s.sample);
  const screen = useDemo((s) => {
    const t = screenText(s);
    return t.lines.join(" ").replace(/[▮▯]+/g, "").trim();
  });
  const ready = power === "ready" && load === "ready";
  const busy = status === "running";
  // Leaving the demo (another scene, the 3D board, another page) always stops the camera.
  useEffect(() => () => void camera().then((c) => c.stopCamera()), []);
  return (
    <HeadingLevel.Provider value={level}>
      <div className="fd">
        <div className="fd-sticky">
          <Disclaimer />
        </div>
        {hint && <p className="hud-sub fd-hint">{hint}</p>}
        <div className="fd-row">
          {power === "off" ? (
            <button className="fd-btn fd-btn--primary" onClick={powerOn}>
              Power on the board
            </button>
          ) : (
            <button
              className="fd-btn"
              onClick={powerOff}
              disabled={power === "booting"}
            >
              Power off
            </button>
          )}
        </div>
        <ModelLoad />
        <p className="fd-screen-read" aria-live="polite">
          Board screen: {screen || "off"}
        </p>

        <div className="fd-block">
          <H>Choose an image</H>
          {power !== "ready" && (
            <p className="fd-small">Power on the board first.</p>
          )}
          <div className="fd-samples" role="group" aria-label="Sample images">
            {D.samples.map((s) => (
              <button
                key={s.id}
                className={
                  "fd-sample" +
                  (sample === s.id ? " is-on" : "") +
                  (s.note ? " fd-sample--wide" : "")
                }
                aria-pressed={sample === s.id}
                disabled={!ready || busy}
                onClick={() => runSample(s.id)}
              >
                <img
                  src={ROOT + s.thumb}
                  alt=""
                  loading="lazy"
                  width={160}
                  height={120}
                />
                <span>{s.label}</span>
              </button>
            ))}
          </div>
        </div>
        <CameraControls />
        {ready && <Settings />}

        <BrowserResult />
        {turn && <TurnControls />}
        <Parts />

        <div className="fd-block">
          <H>My project</H>
          <ul className="fd-list">
            {D.projectFacts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
        <div className="fd-block">
          <H>About the browser model</H>
          <p>{D.model.about}</p>
          <p className="fd-small">
            {D.model.name} by {D.model.by}, {D.model.license} (
            <a href={ROOT + D.model.licenseFile}>license text</a>,{" "}
            <a href={D.model.source} rel="noopener">
              model card
            </a>
            ). Runs with {D.model.runtimeName}. The model and runtime are served
            from this site.
          </p>
        </div>
        <div className="fd-block">
          <H>Photo credits</H>
          <ul className="fd-list fd-small">
            {D.samples.map((s) => (
              <li key={s.id}>
                {s.label}: {s.credit.author}, {s.credit.license} (
                <a href={s.credit.source} rel="noopener">
                  source
                </a>
                )
              </li>
            ))}
          </ul>
        </div>
      </div>
    </HeadingLevel.Provider>
  );
}
