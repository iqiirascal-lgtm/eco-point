"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase";
import {
  Camera,
  Upload,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon,
  RefreshCw,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import DropBoxStatusWidget from "@/components/DropBoxStatusWidget";

// ⚠️ Sesuaikan dengan nama bucket di Supabase Storage Anda (cek menu Storage)
const BUCKET = "waste-photos";
const MAX_RAW_SIZE = 20 * 1024 * 1024;
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
const MAX_DIMENSION = 1280;

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function compressImageFile(source: File): Promise<File> {
  if (source.size <= 350 * 1024) return source;

  const objectUrl = URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca gambar"));
      el.src = objectUrl;
    });

    let { width, height } = img;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return source;

    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!blob || blob.size >= source.size) return source;

    const baseName = source.name.replace(/\.[^.]+$/, "") || "setoran";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return source;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function UploadPage() {
  const [category, setCategory] = useState<"plastic" | "paper">("plastic");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment",
  );
  const [cameraStarting, setCameraStarting] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [sizeInfo, setSizeInfo] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const supabase = createClient();
  const router = useRouter();

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => {
    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/auth");
        return;
      }
      setUserId(user.id);
    };
    init();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async (mode: "environment" | "user" = facingMode) => {
    setMessage(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    setCameraOpen(true);
    setCameraStarting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      stopCamera();
      setMessage({
        type: "error",
        text: "Tidak dapat mengakses kamera secara langsung. Silakan gunakan kamera bawaan atau pilih dari galeri.",
      });
      cameraInputRef.current?.click();
    } finally {
      setCameraStarting(false);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const captured = new File([blob], `setoran-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        handleFile(captured);
        stopCamera();
      },
      "image/jpeg",
      0.9,
    );
  };

  const toggleFacingMode = () => {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    startCamera(next);
  };

  const handleFile = async (f: File) => {
    setMessage(null);
    if (!f.type.startsWith("image/")) {
      setMessage({
        type: "error",
        text: "File harus berupa gambar (PNG/JPG).",
      });
      return;
    }
    if (f.size > MAX_RAW_SIZE) {
      setMessage({ type: "error", text: "Ukuran file awal maksimal 20MB." });
      return;
    }

    setCompressing(true);
    try {
      const optimized = await compressImageFile(f);
      if (optimized.size > MAX_UPLOAD_SIZE) {
        setMessage({
          type: "error",
          text: "Ukuran file masih melebihi 5MB setelah kompresi.",
        });
        return;
      }
      setFile(optimized);
      setPreview(URL.createObjectURL(optimized));
      setSizeInfo(
        optimized.size < f.size
          ? `${formatBytes(f.size)} → ${formatBytes(optimized.size)}`
          : formatBytes(optimized.size),
      );
    } finally {
      setCompressing(false);
    }
  };

  const resetFile = () => {
    setFile(null);
    setPreview(null);
    setSizeInfo(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleSubmit = async () => {
    if (!file || !userId) return;
    setUploading(true);
    setMessage(null);
    try {
      const ext = file.name.split(".").pop();
      const path = `${userId}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(path, file);
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(path);

      const { error: insertError } = await supabase
        .from("waste_submissions")
        .insert({
          user_id: userId,
          category,
          photo_url: urlData.publicUrl,
          status: "pending",
          points_earned: 0,
        });
      if (insertError) throw insertError;

      setMessage({
        type: "success",
        text: "Setoran berhasil dikirim! Tunggu verifikasi admin untuk mendapatkan poin.",
      });
      resetFile();
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err.message || "Gagal mengirim setoran.",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
          Setor Sampah
        </h2>
        <p className="text-sm text-darkgray-medium mt-1">
          Upload foto bukti setoran sampahmu untuk mendapatkan poin.
        </p>
      </div>

      {/* Card Form */}
      <div className="bg-white rounded-2xl p-8 shadow-md shadow-sage/10 max-w-3xl mx-auto">
        {/* Pesan Status */}
        {message && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl mb-6 text-sm font-medium ${
              message.type === "success"
                ? "bg-sage/10 text-sage-dark border border-sage/30"
                : "bg-coral/10 text-coral border border-coral/30"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 size={18} />
            ) : (
              <AlertCircle size={18} />
            )}
            {message.text}
          </div>
        )}

        {/* Jenis Sampah */}
        <label className="block text-sm font-medium text-darkgray mb-3">
          Jenis Sampah
        </label>
        <div className="grid grid-cols-2 gap-4 mb-6">
          <button
            type="button"
            onClick={() => setCategory("plastic")}
            className={`rounded-xl border-2 p-4 text-center transition-all ${
              category === "plastic"
                ? "border-sage bg-sage/10 shadow-sm"
                : "border-lightgray bg-white hover:border-sage/40"
            }`}
          >
            <p
              className={`font-bold ${
                category === "plastic" ? "text-sage-dark" : "text-darkgray"
              }`}
            >
              Plastik
            </p>
            <p className="text-xs text-darkgray-medium mt-1">
              Botol, Kemasan, dll
            </p>
          </button>

          <button
            type="button"
            onClick={() => setCategory("paper")}
            className={`rounded-xl border-2 p-4 text-center transition-all ${
              category === "paper"
                ? "border-sage bg-sage/10 shadow-sm"
                : "border-lightgray bg-white hover:border-sage/40"
            }`}
          >
            <p
              className={`font-bold ${
                category === "paper" ? "text-sage-dark" : "text-darkgray"
              }`}
            >
              Kertas
            </p>
            <p className="text-xs text-darkgray-medium mt-1">
              Kardus, Buku, HVS
            </p>
          </button>
        </div>

        {/* Foto Bukti */}
        <label className="block text-sm font-medium text-darkgray mb-3">
          Foto Bukti
        </label>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />

        {cameraOpen ? (
          <div className="rounded-2xl overflow-hidden border border-lightgray bg-black mb-6">
            <div className="relative">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-72 object-cover"
              />
              {cameraStarting && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white text-xs font-medium">
                  Menyiapkan kamera...
                </div>
              )}
              <button
                type="button"
                onClick={stopCamera}
                aria-label="Tutup kamera"
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X size={18} />
              </button>
              <button
                type="button"
                onClick={toggleFacingMode}
                aria-label="Ganti kamera"
                className="absolute top-3 left-3 px-3 py-1.5 rounded-full bg-black/60 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-black/80"
              >
                <RefreshCw size={14} /> Balik
              </button>
            </div>
            <div className="p-3 bg-[#122b1f] flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={capturePhoto}
                disabled={cameraStarting}
                className="px-6 py-2.5 rounded-xl bg-sage text-white text-sm font-bold flex items-center gap-2 hover:bg-sage-dark transition-colors disabled:opacity-50"
              >
                <Camera size={18} /> Ambil Foto
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/20 transition-colors"
              >
                Batal
              </button>
            </div>
          </div>
        ) : preview ? (
          <div className="relative rounded-xl overflow-hidden border border-lightgray mb-6">
            <img
              src={preview}
              alt="Preview foto sampah"
              className="w-full h-64 object-cover"
            />
            {sizeInfo && (
              <span className="absolute bottom-2 left-2 bg-black/65 text-white rounded-full px-2.5 py-1 text-[11px] font-semibold">
                {sizeInfo}
              </span>
            )}
            <button
              type="button"
              onClick={resetFile}
              className="absolute top-2 right-2 bg-white/90 rounded-full px-3 py-1 text-xs font-bold text-coral hover:bg-white"
            >
              Ganti
            </button>
          </div>
        ) : (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className="w-full border-2 border-dashed border-lightgray rounded-xl p-5 flex flex-col items-center justify-center gap-3 hover:border-sage/60 transition-colors mb-6"
          >
            <div className="w-12 h-12 rounded-2xl bg-sage/10 text-sage flex items-center justify-center">
              <Camera size={24} />
            </div>
            <div className="text-center">
              <p className="text-sm font-bold text-darkgray">
                {compressing
                  ? "Mengoptimalkan ukuran foto..."
                  : "Ambil foto langsung atau pilih dari galeri"}
              </p>
              <p className="text-xs text-darkgray-medium mt-0.5">
                PNG/JPG otomatis dikompres agar cepat terunggah
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 w-full max-w-sm pt-1">
              <button
                type="button"
                onClick={() => startCamera()}
                className="py-2.5 px-3 rounded-xl bg-sage text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 hover:bg-sage-dark transition-colors"
              >
                <Camera size={16} /> Buka Kamera
              </button>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl border border-lightgray bg-white text-darkgray text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 hover:bg-offwhite transition-colors"
              >
                <ImageIcon size={16} /> Pilih Galeri
              </button>
            </div>
          </div>
        )}

        {/* Tombol Kirim */}
        <button
          onClick={handleSubmit}
          disabled={!file || uploading}
          className={`w-full py-3 rounded-xl flex items-center justify-center gap-2 text-sm font-bold [font-family:var(--font-bricolage)] transition-colors ${
            !file || uploading
              ? "bg-sage/50 text-white cursor-not-allowed"
              : "bg-sage text-white hover:bg-sage-dark shadow-sm"
          }`}
        >
          {uploading ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            <>
              <Upload size={18} /> Kirim Setoran
            </>
          )}
        </button>
      </div>

      {/* Live Status Drop-Box Kampus */}
      <DropBoxStatusWidget compact selectedCategory={category} />
    </div>
  );
}
