import base64
import json
import re
import asyncio
import aiohttp
import os
import requests
import logging
from aiohttp import web
from Crypto.Cipher import AES
from Crypto.Util import Counter
from struct import pack, unpack

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# --- Mega.nz Crypto Functions (copied from mega.py to avoid Python 3.12 import issues) ---

def base64_to_a32(s):
    """Convert base64 string to array of 32-bit integers"""
    return str_to_a32(base64.urlsafe_b64decode(s + '=='))

def str_to_a32(b):
    """Convert bytes to array of 32-bit integers"""
    if isinstance(b, str):
        b = b.encode("utf8")
    if len(b) % 4:
        b += b'\0' * (4 - len(b) % 4)
    return unpack('>%dI' % (len(b) / 4), b)

def a32_to_str(a):
    """Convert array of 32-bit integers to bytes"""
    return pack('>%dI' % len(a), *a)

def base64_url_decode(data):
    """Decode base64 URL-safe string"""
    data += '=='[(2 - len(data) * 3) % 4:]
    for search, replace in (('-', '+'), ('_', '/'), (',', '')):
        data = data.replace(search, replace)
    return base64.b64decode(data)

def decrypt_key(a, key):
    """Decrypt key using AES ECB"""
    cipher = AES.new(a32_to_str(key), AES.MODE_ECB)
    decrypted = cipher.decrypt(a32_to_str(a))
    return str_to_a32(decrypted)

def decrypt_attr(attr, key):
    """Decrypt file attributes"""
    cipher = AES.new(a32_to_str(key), AES.MODE_CBC, b'\0' * 16)
    attr = cipher.decrypt(attr)
    attr = attr.rstrip(b'\0')
    return json.loads(attr[4:])  # Skip "MEGA" prefix


# --- Mega.nz Decryption Logic ---

def get_info(file_id, key):
    jdata = [{
        "a": "g",
        "esid": "",
        "g": 1,
        "ssl": 2,  # Force SSL
        "p": file_id
    }]
    headers={
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/45.0.2454.93 Safari/537.36',
    }
    # Using synchronous requests here for metadata (fast enough)
    response = requests.post('https://g.api.mega.co.nz/cs?domain=meganz&id=0&lang=en', headers=headers, json=jdata).json()
    
    # Handle potential API errors
    if isinstance(response, int):
        return None
    
    # Check if response is a list but contains an error code as first element
    if isinstance(response, list) and len(response) > 0 and isinstance(response[0], int):
        logger.error(f"Mega API returned error code: {response[0]}")
        return None
        
    cipher = AES.new(key, AES.MODE_CBC, bytes.fromhex('00000000000000000000000000000000'))
    
    attr_data = response[0]['at']
    # Fix base64 padding
    attr_data += '==' 
    
    plaintext = cipher.decrypt(base64.urlsafe_b64decode(attr_data))
    
    # Remove "MEGA" prefix if present and strip null bytes
    try:
        decrypted_str = re.sub(rb'[\x00-\x1F\x80-\xFF]', b'', plaintext.replace(b'\0', b'')[4:]).decode()
        response[0]['at'] = json.loads(decrypted_str)
    except Exception as e:
        # Fallback if decryption fails slightly or format differs
        response[0]['at'] = {'n': 'mega_video.mp4'}
        
    return response

def generate_key_and_iv(file_key):
    b = base64.urlsafe_b64decode(file_key + '==')
    b = b.ljust(4 * ((len(b) + 3) // 4), b'\0')
    to_key = list(unpack('!{}L'.format(len(b) // 4), b))
    to_iv = to_key[4:6] + [0, 0]
    to_key_len = len(to_key)
    
    if to_key_len == 4:
        k = [to_key[0], to_key[1], to_key[2], to_key[3]]
        key = pack('!4L', *k)
    elif to_key_len == 8:
        k = [to_key[0] ^ to_key[4], to_key[1] ^ to_key[5], to_key[2] ^ to_key[6], to_key[3] ^ to_key[7]]
        key = pack('!4L', *k)
    else:
        raise ValueError("Invalid key, please verify your MEGA url.")
    
    iv = pack('!4L', *to_iv)
    return key, iv

def generate_key_only(key_string):
    """Generate only the key (for folders, no IV needed)"""
    b = base64.urlsafe_b64decode(key_string + '==')
    b = b.ljust(4 * ((len(b) + 3) // 4), b'\0')
    to_key = list(unpack('!{}L'.format(len(b) // 4), b))
    to_key_len = len(to_key)
    
    if to_key_len == 4:
        k = [to_key[0], to_key[1], to_key[2], to_key[3]]
        key = pack('!4L', *k)
    elif to_key_len == 8:
        k = [to_key[0] ^ to_key[4], to_key[1] ^ to_key[5], to_key[2] ^ to_key[6], to_key[3] ^ to_key[7]]
        key = pack('!4L', *k)
    else:
        raise ValueError("Invalid key, please verify your MEGA url.")
    
    return key


def mega_file(url):
    try:
        # Regex to handle both format # and !
        m = re.search(r'file/([A-Za-z0-9_-]+)[#!]([A-Za-z0-9_-]+)', url)
        if not m:
            # Try alternate format
            m = re.search(r'#!([A-Za-z0-9_-]+)[#!]([A-Za-z0-9_-]+)', url)
            
        if not m:
            return {'ok': False, 'error': "Invalid Mega URL format"}

        logger.info(f"Generating key/IV for file {m[1]}")
        key, iv = generate_key_and_iv(m[2])
        
        logger.info(f"Calling get_info for file {m[1]}")
        info = get_info(m[1], key)
        
        logger.info(f"get_info returned type: {type(info)}, value: {info if isinstance(info, int) else 'list'}")
        
        # Check if info is None or an error int
        if not info or isinstance(info, int):
             logger.error(f"File not found or API error: {info}")
             return {'ok': False, 'error': "File not found or deleted"}
        
        # Ensure info is a list with at least one element
        if not isinstance(info, list) or len(info) == 0:
            logger.error(f"Invalid response type: {type(info)}")
            return {'ok': False, 'error': "Invalid response from Mega API"}

        logger.info("Extracting file metadata from response")
        return {
            'ok': True,
            'url': info[0]['g'],
            'file_name': info[0]['at']['n'],
            'file_size': info[0]['s'],
            'key': key,
            'iv': iv,
        }
    except Exception as e:
        logger.error(f"Error in mega_file: {e}")
        logger.exception("Full traceback:")
        return {
            'ok': False,
            'error': repr(e),
        }


# --- Mega.nz Folder Support ---

def get_folder_contents(folder_id, folder_key):
    """Fetch folder contents from Mega API (public folder link)"""
    # For public folder links, we need to use a different API format
    jdata = [{
        "a": "f",     # Folder contents request
        "c": 1,       # Include children  
        "r": 1,       # Recursive (1 = include subfolders)
        "ca": 1       # Include attributes
    }]
    
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/45.0.2454.93 Safari/537.36',
    }
    
    try:
        # For public folders, use simpler API endpoint
        response = requests.post(
            f'https://g.api.mega.co.nz/cs?id=0&n={folder_id}',
            headers=headers,
            json=jdata
        ).json()
        
        logger.info(f"Mega API Response type: {type(response)}")
        
        # Mega returns error codes as negative integers
        if isinstance(response, int):
            error_codes = {
                -2: "File/folder not found or deleted",
                -3: "Invalid request",
                -9: "Folder does not exist",
                -11: "Access denied",
            }
            error_msg = error_codes.get(response, f"Mega API error code: {response}")
            logger.error(f"Mega API error: {error_msg}")
            return None
        
        if not isinstance(response, list) or len(response) == 0:
            logger.error(f"Unexpected response format: {type(response)}")
            return None
            
        return response[0]
    except Exception as e:
        logger.error(f"Error fetching folder contents: {e}")
        return None

def decrypt_node_key(encrypted_key, folder_key):
    """Decrypt a file's node key using the folder key"""
    try:
        # The encrypted key format is "owner_id:encrypted_data"
        if ':' in encrypted_key:
            parts = encrypted_key.split(':')
            encrypted_data = parts[1] if len(parts) > 1 else parts[0]
        else:
            encrypted_data = encrypted_key
        
        # Decode the encrypted key
        encrypted_bytes = base64.urlsafe_b64decode(encrypted_data + '==')
        
        # Decrypt using folder key (ECB mode for key decryption)
        cipher = AES.new(folder_key, AES.MODE_ECB)
        decrypted = cipher.decrypt(encrypted_bytes)
        
        # Return the FULL decrypted structure (32 bytes), not just first 16
        # This contains both the key and IV information that generate_key_and_iv needs
        file_key_str = base64.urlsafe_b64encode(decrypted).decode().rstrip('=')
        
        return file_key_str
    except Exception as e:
        logger.error(f"Error decrypting node key: {e}")
        return None

def mega_folder(url):
    """Parse folder URL and return list of video files"""
    try:
        # Match folder URL pattern
        m = re.search(r'folder/([A-Za-z0-9_-]+)[#!]([A-Za-z0-9_-]+)', url)
        
        if not m:
            return {'ok': False, 'error': "Invalid Mega folder URL format"}
        
        folder_id = m[1]
        folder_key_str = m[2]
        
        # Generate folder key (no IV needed for folders)
        folder_key = generate_key_only(folder_key_str)

        
        # Get folder contents
        folder_data = get_folder_contents(folder_id, folder_key)
        
        if not folder_data or 'f' not in folder_data:
            return {'ok': False, 'error': "Could not fetch folder contents or folder is empty"}
        
        # Process files
        files = []
        video_extensions = {'.mp4', '.mkv', '.avi', '.mov', '.webm', '.flv', '.wmv', '.m4v', '.mpg', '.mpeg'}
        
        for node in folder_data['f']:
            # Skip folders (t=1), only process files (t=0)
            if node.get('t', 0) != 0:
                continue
            
            file_id = node.get('h')
            encrypted_key = node.get('k')
            encrypted_attr = node.get('a')
            file_size = node.get('s', 0)
            
            if not file_id or not encrypted_key:
                continue
            
            # Decrypt the file's node key
            decrypted_key = decrypt_node_key(encrypted_key, folder_key)
            if not decrypted_key:
                continue
            
            # Decrypt attributes to get filename
            # For public folders, attributes are encrypted with the FOLDER key, not the file key!
            filename = 'unknown.bin'
            if encrypted_attr:
                try:
                    # Use the folder's master key for attribute decryption
                    cipher = AES.new(folder_key, AES.MODE_CBC, bytes(16))  # Zero IV
                    attr_bytes = base64.urlsafe_b64decode(encrypted_attr + '==')
                    decrypted_attr = cipher.decrypt(attr_bytes)
                    
                    # Remove MEGA prefix and null bytes
                    decrypted_str = re.sub(rb'[\x00-\x1F\x80-\xFF]', b'', decrypted_attr.replace(b'\0', b'')[4:]).decode()
                    attr_json = json.loads(decrypted_str)
                    filename = attr_json.get('n', 'unknown.bin')
                    logger.info(f"Decrypted filename: {filename}")
                except Exception as e:
                    logger.warning(f"Could not decrypt attributes for file {file_id}: {e}")
            
            # Check if it's a video file
            file_ext = os.path.splitext(filename.lower())[1]
            if file_ext not in video_extensions:
                continue
            
            # Construct individual file URL
            file_url = f"https://mega.nz/file/{file_id}#{decrypted_key}"
            
            files.append({
                'id': file_id,
                'name': filename,
                'size': file_size,
                'url': file_url,
                'extension': file_ext
            })
        
        if len(files) == 0:
            return {'ok': False, 'error': "No video files found in this folder"}
        
        return {
            'ok': True,
            'files': files,
            'count': len(files)
        }
        
    except Exception as e:
        logger.exception("Error processing folder")
        return {
            'ok': False,
            'error': repr(e),
        }

def mega_file_in_folder(url):
    """
    Handle URLs like: mega.nz/folder/ID#KEY/file/FILEID
    Uses built-in crypto functions (no external dependencies)
    Based on: https://stackoverflow.com/questions/65707839/
    """
    try:
        # Parse the compound URL
        match = re.search(r'folder/([A-Za-z0-9_-]+)[#!]([A-Za-z0-9_-]+)/file/([A-Za-z0-9_-]+)', url)
        
        if not match:
            return None  # Not this format
        
        root_folder = match[1]
        shared_enc_key = match[2]
        target_file_id = match[3]
        
        logger.info(f"Using mega.crypto to extract file {target_file_id} from folder {root_folder}")
        
        # Convert shared key to a32 format
        shared_key = base64_to_a32(shared_enc_key)
        
        # Get folder contents from Mega API
        data = [{"a": "f", "c": 1, "ca": 1, "r": 1}]
        response = requests.post(
            "https://g.api.mega.co.nz/cs",
            params={'id': 0, 'n': root_folder},
            data=json.dumps(data)
        )
        json_resp = response.json()
        
        if not isinstance(json_resp, list) or len(json_resp) == 0:
            logger.error(f"Invalid folder response: {json_resp}")
            return {'ok': False, 'error': "Could not fetch folder contents"}
        
        nodes = json_resp[0].get("f", [])
        logger.info(f"Found {len(nodes)} nodes in folder")
        
        # Find target file node
        target_node = None
        for node in nodes:
            if node.get("h") == target_file_id:
                target_node = node
                break
        
        if not target_node:
            logger.error(f"File {target_file_id} not found in folder")
            return {'ok': False, 'error': "File not found in folder"}
        
        # Check if it's a file (t=0) not folder (t=1)
        if target_node.get("t", 0) != 0:
            return {'ok': False, 'error': "Target is a folder, not a file"}
        
        # Decrypt the node's key
        encrypted_key_str = target_node.get("k", "")
        if ":" not in encrypted_key_str:
            return {'ok': False, 'error': "Invalid node key format"}
        
        # Decrypt key using shared folder key
        encrypted_key = base64_to_a32(encrypted_key_str.split(":")[1])
        key = decrypt_key(encrypted_key, shared_key)
        
        # For files: XOR operation to get final key
        # k = (key[0] ^ key[4], key[1] ^ key[5], key[2] ^ key[6], key[3] ^ key[7])
        k = (key[0] ^ key[4], key[1] ^ key[5], key[2] ^ key[6], key[3] ^ key[7])
        
        logger.info(f"Decrypted file key successfully")
        
        # Decrypt file attributes to get filename
        encrypted_attrs = target_node.get("a", "")
        attrs = decrypt_attr(base64_url_decode(encrypted_attrs), k)
        filename = attrs.get("n", "video.mp4")
        file_size = target_node.get("s", 0)
        
        logger.info(f"Found file: {filename} ({file_size} bytes)")
        
        # Convert k tuple to bytes for AES key
        aes_key = a32_to_str(k)
        
        # Construct IV from original key elements [4:6] + zeros
        iv_a32 = (key[4], key[5], 0, 0)
        aes_iv = a32_to_str(iv_a32)
        
        logger.info(f"Prepared AES key and IV")
        
        # Request download URL from Mega API
        data = [{'a': 'g', 'g': 1, 'n': target_file_id}]
        response = requests.post(
            "https://g.api.mega.co.nz/cs",
            params={'id': 0, 'n': root_folder},
            data=json.dumps(data)
        )
        download_resp = response.json()
        
        if not isinstance(download_resp, list) or len(download_resp) == 0:
            logger.error(f"Invalid download URL response: {download_resp}")
            return {'ok': False, 'error': "Could not get download URL"}
        
        if isinstance(download_resp[0], int):
            logger.error(f"Mega API error: {download_resp[0]}")
            return {'ok': False, 'error': f"Mega API error: {download_resp[0]}"}
        
        download_url = download_resp[0].get('g')
        if not download_url:
            return {'ok': False, 'error': "No download URL in response"}
        
        logger.info(f"Got download URL, streaming file: {filename}")
        
        # Return file info structure for streaming
        return {
            'ok': True,
            'url': download_url,
            'file_name': filename,
            'file_size': file_size,
            'key': aes_key,
            'iv': aes_iv,
        }
        
    except Exception as e:
        logger.exception("Error in mega_file_in_folder with mega.crypto")
        return {
            'ok': False,
            'error': repr(e),
        }



# --- Server Handlers ---

async def stream_mega_file(request, file_info):
    # Parse Range header if present
    range_header = request.headers.get('Range')
    start = 0
    end = file_info['file_size'] - 1
    is_range_request = False
    
    if range_header:
        # Parse "bytes=start-end" format
        try:
            range_match = re.match(r'bytes=(\d+)-(\d*)', range_header)
            if range_match:
                is_range_request = True
                start = int(range_match.group(1))
                if range_match.group(2):
                    end = int(range_match.group(2))
                else:
                    end = file_info['file_size'] - 1
                
                # Ensure valid range
                start = max(0, min(start, file_info['file_size'] - 1))
                end = max(start, min(end, file_info['file_size'] - 1))
                
                logger.info(f"Range request: bytes {start}-{end}/{file_info['file_size']}")
        except Exception as e:
            logger.warning(f"Could not parse Range header: {e}")
            is_range_request = False
    
    # Calculate content length for this request
    content_length = end - start + 1
    
    # Initialize CTR counter with the IV
    # For range requests, we need to adjust the counter to the starting position
    initial_counter_value = int.from_bytes(file_info['iv'], byteorder='big')
    # Add the block offset (AES CTR uses 16-byte blocks)
    counter_offset = start // 16
    counter = Counter.new(128, initial_value=initial_counter_value + counter_offset)
    cipher = AES.new(file_info['key'], AES.MODE_CTR, counter=counter)
    
    # If starting mid-block, we need to decrypt from the block start
    block_start = (start // 16) * 16
    skip_bytes = start - block_start
    
    # Configure timeouts to prevent hanging connections
    timeout = aiohttp.ClientTimeout(
        total=None,  # No total timeout (streaming can be long)
        connect=30,  # 30 seconds to establish connection
        sock_read=60  # 60 seconds between reads (prevents hanging on slow connections)
    )
    
    connector = aiohttp.TCPConnector(
        ssl=False,
        limit=100,  # Connection pool limit
        limit_per_host=10,
        ttl_dns_cache=300  # Cache DNS for 5 minutes
    )
    
    bytes_sent = 0
    decrypted_response = None
    
    try:
        # Prepare headers
        if is_range_request:
            headers = {
                'Content-Type': 'video/mp4',
                'Content-Disposition': f'inline; filename="{file_info["file_name"]}"',
                'Content-Length': str(content_length),
                'Content-Range': f'bytes {start}-{end}/{file_info["file_size"]}',
                'Access-Control-Allow-Origin': '*',
                'Accept-Ranges': 'bytes',
                'Cache-Control': 'public, max-age=3600',
            }
            status = 206  # Partial Content
        else:
            headers = {
                'Content-Type': 'video/mp4',
                'Content-Disposition': f'inline; filename="{file_info["file_name"]}"',
                'Content-Length': str(file_info['file_size']),
                'Access-Control-Allow-Origin': '*',
                'Accept-Ranges': 'bytes',
                'Cache-Control': 'public, max-age=3600',
            }
            status = 200
        
        async with aiohttp.ClientSession(connector=connector, timeout=timeout) as session:
            # Request the range from Mega
            request_headers = {}
            if is_range_request:
                request_headers['Range'] = f'bytes={block_start}-{end}'
            
            async with session.get(file_info['url'], headers=request_headers) as response:
                # Create stream response
                decrypted_response = web.StreamResponse(status=status, headers=headers)
                await decrypted_response.prepare(request)
                
                # Track how many bytes we've processed and sent
                bytes_processed = 0
                bytes_to_send = content_length
                
                # Stream, decrypt, and serve chunks
                async for chunk in response.content.iter_chunked(64 * 1024):  # 64KB chunks
                    if chunk:
                        decrypted_chunk = cipher.decrypt(chunk)
                        
                        # Handle partial blocks at start
                        if skip_bytes > 0 and bytes_processed == 0:
                            decrypted_chunk = decrypted_chunk[skip_bytes:]
                            skip_bytes = 0
                        
                        # Limit to requested range
                        if bytes_sent + len(decrypted_chunk) > bytes_to_send:
                            decrypted_chunk = decrypted_chunk[:bytes_to_send - bytes_sent]
                        
                        if decrypted_chunk:
                            await decrypted_response.write(decrypted_chunk)
                            bytes_sent += len(decrypted_chunk)
                            bytes_processed += len(chunk)
                        
                        # Stop if we've sent all requested bytes
                        if bytes_sent >= bytes_to_send:
                            break

                            await decrypted_response.drain()
                
                await decrypted_response.write_eof()
                logger.info(f"Successfully streamed {bytes_sent} bytes of {file_info['file_name']}")
                return decrypted_response
    
    except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError) as e:
        # Client disconnected (user paused, closed tab, etc.) - this is normal
        logger.info(f"Client disconnected after {bytes_sent} bytes: {type(e).__name__}")
        if decrypted_response:
            return decrypted_response
        raise web.HTTPClientError(text="Client disconnected")
        
    except asyncio.TimeoutError:
        logger.warning(f"Timeout while streaming {file_info['file_name']} after {bytes_sent} bytes")
        if decrypted_response:
            return decrypted_response
        raise web.HTTPRequestTimeout(text="Connection timeout")
                    
    except aiohttp.ClientError as e:
        logger.error(f"Connection error to Mega.nz: {type(e).__name__} - {str(e)}")
        raise web.HTTPServiceUnavailable(text="Error connecting to Mega.nz. Please try again.")
        
    except Exception as e:
        logger.exception(f"Unexpected error while streaming after {bytes_sent} bytes")
        raise

async def handler(request):
    try:
        # Filter out Range requests for now (Video seeking might be limited)
        if request.headers.get('Range', None) is not None:
             # Basic handling to just ignore range and stream from start 
             # (Better than 416 error for some players)
             pass 

        mega_url = request.query.get("url", None)
        
        if mega_url is None:
            return web.Response(text="StreamVault Backend is Running. Use /download?url=YOUR_MEGA_LINK")
        
        logger.info(f"Processing Mega URL: {mega_url[:50]}...")
        
        # Try folder+file format first (mega.nz/folder/ID#KEY/file/FILEID)
        if '/folder/' in mega_url and '/file/' in mega_url:
            file_info = mega_file_in_folder(mega_url)
            if file_info is None:
                # Not a folder+file URL, try regular
                file_info = mega_file(mega_url)
        else:
            # Regular file URL
            file_info = mega_file(mega_url)
        
        if file_info['ok']:
            logger.info(f"Streaming file: {file_info['file_name']}")
            return await stream_mega_file(request, file_info)
        else:
            logger.error(f"Failed to process Mega URL: {file_info.get('error')}")
            return web.Response(status=400, text=f"Error: {file_info.get('error', 'Unknown error')}")

            
    except Exception as e:
        logger.exception("Unexpected error in handler")
        return web.Response(status=500, text=repr(e))

async def health_check(request):
    """Health check endpoint for monitoring and load balancers"""
    return web.json_response({
        'status': 'healthy',
        'service': 'StreamVault Backend',
        'version': '1.0.0'
    })

async def list_handler(request):
    """Handle folder listing requests"""
    try:
        mega_url = request.query.get("url", None)
        
        if mega_url is None:
            return web.json_response({
                'ok': False,
                'error': 'Missing url parameter'
            }, status=400)
        
        logger.info(f"Processing Mega folder URL: {mega_url[:50]}...")
        
        # Check if it's a folder URL
        if '/folder/' not in mega_url:
            return web.json_response({
                'ok': False,
                'error': 'Not a folder URL. Use /download for file URLs.'
            }, status=400)
        
        folder_info = mega_folder(mega_url)
        
        if folder_info['ok']:
            logger.info(f"Found {folder_info['count']} video(s) in folder")
            return web.json_response(folder_info)
        else:
            logger.error(f"Failed to process folder: {folder_info.get('error')}")
            return web.json_response(folder_info, status=400)
            
    except Exception as e:
        logger.exception("Unexpected error in list_handler")
        return web.json_response({
            'ok': False,
            'error': repr(e)
        }, status=500)

# --- Entry Point ---

if __name__ == '__main__':
    # Get port from environment variable or default to 9005
    port = int(os.getenv('STREAMVAULT_PORT', '9005'))
    
    app = web.Application()
    app.router.add_get('/download', handler)
    app.router.add_get('/list', list_handler)
    app.router.add_get('/health', health_check)
    
    logger.info(f"Starting StreamVault Backend on port {port}...")
    logger.info("Endpoints: /download, /list, /health")
    
    web.run_app(app, host='0.0.0.0', port=port)