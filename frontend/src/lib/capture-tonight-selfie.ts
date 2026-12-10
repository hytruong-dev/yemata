import { mediaApi } from "@/lib/api";

/** One-shot front camera capture for optional "check-in tối nay" Live Badge. */
export async function captureTonightSelfieUrl(): Promise<string> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Trình duyệt không hỗ trợ Camera.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: "user",
      width: { ideal: 720 },
      height: { ideal: 960 },
    },
  });

  try {
    const video = document.createElement("video");
    video.playsInline = true;
    video.muted = true;
    video.srcObject = stream;
    await video.play();

    // Wait for a frame to be ready
    await new Promise<void>((resolve) => {
      if (video.readyState >= 2) {
        resolve();
        return;
      }
      video.onloadeddata = () => resolve();
    });
    await new Promise((r) => setTimeout(r, 250));

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Không chụp được khung hình.");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Không tạo được JPEG."))),
        "image/jpeg",
        0.85,
      );
    });

    const file = new File([blob], `tonight-checkin-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });
    const uploaded = await mediaApi.upload(file, "kyc");
    return uploaded.url;
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
