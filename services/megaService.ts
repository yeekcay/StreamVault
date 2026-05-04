
interface MegaFile {
    url: string;
    filename: string;
    size: number;
}

// Helper: Convert Base64 URL safe string to Uint8Array
function base64UrlToBytes(base64Url: string): Uint8Array {
    // Add padding if needed
    const padding = '='.repeat((4 - base64Url.length % 4) % 4);
    const base64 = (base64Url + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

// Helper: Convert Uint8Array to Uint32Array (Big Endian)
function bytesToUint32Array(bytes: Uint8Array): Uint32Array {
    const view = new DataView(bytes.buffer);
    const len = bytes.length / 4;
    const arr = new Uint32Array(len);
    for (let i = 0; i < len; i++) {
        arr[i] = view.getUint32(i * 4, false); // false = Big Endian
    }
    return arr;
}

// Helper: Convert Uint32Array back to Uint8Array (Big Endian)
function uint32ArrayToBytes(arr: Uint32Array): Uint8Array {
    const buffer = new ArrayBuffer(arr.length * 4);
    const view = new DataView(buffer);
    for (let i = 0; i < arr.length; i++) {
        view.setUint32(i * 4, arr[i], false); // false = Big Endian
    }
    return new Uint8Array(buffer);
}

// Logic to derive the AES Key from the URL Key string
function getDecryptionKey(keyStr: string): Uint8Array {
    const keyBytes = base64UrlToBytes(keyStr);
    const keyLongs = bytesToUint32Array(keyBytes);

    let finalKey: Uint32Array;

    if (keyLongs.length === 4) {
        finalKey = keyLongs;
    } else if (keyLongs.length === 8) {
        finalKey = new Uint32Array(4);
        finalKey[0] = keyLongs[0] ^ keyLongs[4];
        finalKey[1] = keyLongs[1] ^ keyLongs[5];
        finalKey[2] = keyLongs[2] ^ keyLongs[6];
        finalKey[3] = keyLongs[3] ^ keyLongs[7];
    } else {
        throw new Error("Invalid Mega Key length");
    }

    return uint32ArrayToBytes(finalKey);
}

// Decrypt the 'at' (attributes) string to get filename
async function decryptAttributes(at: string, key: Uint8Array): Promise<{ n: string }> {
    const atBytes = base64UrlToBytes(at);

    // Mega uses AES-CBC with zero IV for attributes
    const iv = new Uint8Array(16).fill(0);

    const cryptoKey = await window.crypto.subtle.importKey(
        "raw",
        key,
        { name: "AES-CBC" },
        false,
        ["decrypt"]
    );

    try {
        const decryptedBuffer = await window.crypto.subtle.decrypt(
            { name: "AES-CBC", iv: iv },
            cryptoKey,
            atBytes
        );

        let decryptedString = new TextDecoder().decode(decryptedBuffer);

        if (decryptedString.startsWith('MEGA')) {
            decryptedString = decryptedString.substring(4);
        }

        decryptedString = decryptedString.replace(/\0/g, '');

        return JSON.parse(decryptedString);
    } catch (e) {
        console.error("Attribute Decryption Error", e);
        return { n: "Unknown Filename" };
    }
}

export const resolveMegaLink = async (megaUrl: string): Promise<MegaFile> => {
    // Special handling for folder+file URLs (mega.nz/folder/ID#KEY/file/FILEID)
    // These are handled entirely by the backend, so we skip client-side decryption
    if (megaUrl.includes('/folder/') && megaUrl.includes('/file/')) {
        console.log('Detected folder+file URL, delegating to backend');
        // Just pass through to backend, use default metadata
        const proxyUrl = `/download?url=${encodeURIComponent(megaUrl)}`;
        return {
            url: proxyUrl,
            filename: "Loading...",  // Backend will provide actual filename
            size: 0  // Backend will provide actual size
        };
    }

    // 1. Client-Side Metadata Parsing
    // We keep this to give the UI a fast Title/Size without hitting the backend yet.
    const match = megaUrl.match(/file\/([A-Za-z0-9_-]+)[#!]([A-Za-z0-9_-]+)/);

    if (!match) {
        throw new Error("Invalid Mega.nz URL format.");
    }

    const fileId = match[1];
    const keyString = match[2];
    const key = getDecryptionKey(keyString);

    const domain = "meganz";
    const lang = "en";
    const apiUrl = `https://g.api.mega.co.nz/cs?domain=${domain}&lang=${lang}&id=0`;

    // Retrieve file metadata from Mega API
    const payload = [{
        "a": "g",
        "g": 1,
        "ssl": 2,
        "p": fileId
    }];

    const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!Array.isArray(data) || !data[0] || typeof data[0] === 'number') {
        throw new Error(`Mega API Error: ${JSON.stringify(data)}`);
    }

    const fileData = data[0];
    const size = fileData.s;
    const attributesEncrypted = fileData.at;

    let filename = "mega-video.mp4";
    if (attributesEncrypted) {
        const attrs = await decryptAttributes(attributesEncrypted, key);
        if (attrs && attrs.n) {
            filename = attrs.n;
        }
    }

    // 2. Construct Backend Stream URL
    // Instead of returning the raw encrypted link, we point to our backend proxy.
    // The backend will handle the AES-CTR decryption stream.
    // We assume the backend is proxied at the same origin under /download
    const proxyUrl = `/download?url=${encodeURIComponent(megaUrl)}`;

    return {
        url: proxyUrl,
        filename: filename,
        size: size
    };
};


// Check if URL is a folder link (NOT a folder+file link)
export const isMegaFolder = (url: string): boolean => {
    // Exclude folder+file URLs like: mega.nz/folder/ID#KEY/file/FILEID
    // Those should be treated as regular file links (backend handles them)
    if (url.includes('/folder/') && url.includes('/file/')) {
        return false;  // It's a folder+file URL, not a pure folder
    }
    return url.includes('/folder/') && url.includes('#');
};


// Fetch folder file list from backend
export const fetchMegaFolder = async (folderUrl: string) => {
    try {
        const response = await fetch(`/list?url=${encodeURIComponent(folderUrl)}`);
        const data = await response.json();

        if (!data.ok) {
            throw new Error(data.error || 'Failed to fetch folder contents');
        }

        return data;
    } catch (error) {
        console.error('Error fetching folder:', error);
        throw error;
    }
};

