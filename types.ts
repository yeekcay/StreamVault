
export interface VideoMetadata {
    id: string;
    url: string;
    filename: string;
    title: string;
    addedAt: number;
    originalUrl?: string;
    isMega?: boolean;
}

export enum PlayerState {
    IDLE = 'idle',
    LOADING = 'loading',
    PLAYING = 'playing',
    PAUSED = 'paused',
    ERROR = 'error'
}

export interface Settings {
    theme: 'dark' | 'light';
    videoQuality: 'auto' | '1080p' | '720p' | '480p' | '360p';
}

// Folder support types
export interface MegaFolderFile {
    id: string;          // File ID
    name: string;        // Filename
    size: number;        // File size in bytes
    url: string;         // Individual file URL
    extension: string;   // File extension (e.g., '.mp4')
}

export interface MegaFolderResponse {
    ok: boolean;
    files?: MegaFolderFile[];
    count?: number;
    error?: string;
}

