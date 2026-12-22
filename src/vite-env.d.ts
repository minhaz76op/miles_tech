/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_BKASH_RECEIVER_NUMBER?: string;
  readonly VITE_NAGAD_RECEIVER_NUMBER?: string;
  readonly VITE_BKASH_CASHOUT_RATE?: string;
  readonly VITE_NAGAD_CASHOUT_RATE?: string;
  readonly VITE_WHATSAPP_SUPPORT_NUMBER?: string;
  readonly VITE_CLOUDINARY_CLOUD_NAME?: string;
  readonly VITE_CLOUDINARY_UPLOAD_PRESET?: string;
  readonly VITE_CLOUDINARY_FOLDER?: string;
  readonly VITE_IMGBB_API_KEY?: string;
  readonly VITE_IMAGE_UPLOAD_PROVIDER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
