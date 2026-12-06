import "server-only";
import QRCode from "qrcode";

/** A QR code for a link, as an SVG string (dark modules on white). */
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1b3a2d", light: "#ffffff" } });
}
