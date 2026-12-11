"use client";

import { useEffect, useRef, useState } from "react";
import { PenTool, Trash2, Save, Loader2, Check } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileSettingsApi } from "@/lib/api/profile-settings";

export default function UserSignaturePage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [existingUrl, setExistingUrl] = useState<string | null>(null);

  useEffect(() => {
    profileSettingsApi
      .getSignature()
      .then((res) => {
        setExistingUrl(res?.signature_url || res?.signature || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function getPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111827";
    setDrawing(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function handlePointerUp() {
    setDrawing(false);
  }

  function handleClear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }

  async function handleSave() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    try {
      const dataUrl = canvas.toDataURL("image/png");
      await profileSettingsApi.updateSignature(dataUrl);
      setExistingUrl(dataUrl);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ProfileShell title="امضای دیجیتال">
      <div className="mx-auto max-w-2xl space-y-5">
        {saved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-600">
            <Check className="h-4 w-4" />
            امضای دیجیتال با موفقیت ذخیره شد.
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
            <PenTool className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">رسم امضا</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              <>
                {existingUrl && (
                  <div className="rounded-xl border bg-muted/30 p-3">
                    <p className="mb-2 text-xs text-muted-foreground">
                      امضای فعلی شما:
                    </p>
                    <img
                      src={existingUrl}
                      alt="امضای فعلی"
                      className="max-h-24 rounded bg-white p-2"
                    />
                  </div>
                )}

                <div className="overflow-hidden rounded-xl border bg-white">
                  <canvas
                    ref={canvasRef}
                    width={600}
                    height={220}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    className="h-52 w-full cursor-crosshair touch-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium hover:bg-muted"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    پاک کردن
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    ذخیره امضا
                  </button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
