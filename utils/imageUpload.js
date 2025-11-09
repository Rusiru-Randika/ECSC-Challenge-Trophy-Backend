const axios = require('axios');
const FormData = require('form-data');

/**
 * Upload image to FreeImage.host (free image hosting service)
 * API Documentation: https://freeimage.host/page/api
 * 
 * @param {Buffer|String} imageBuffer - Image buffer or base64 string
 * @param {String} imageName - Optional image name
 * @returns {Promise<String>} - Returns the image URL
 */
async function uploadToFreeImage(imageBuffer, imageName = 'team-logo') {
  const apiKey = process.env.FREEIMAGE_API_KEY;
  
  if (!apiKey) {
    throw new Error('FREEIMAGE_API_KEY not found in environment variables');
  }

  try {
    const formData = new FormData();
    
    // Convert buffer to base64 if it's a buffer
    const imageData = Buffer.isBuffer(imageBuffer) 
      ? imageBuffer.toString('base64')
      : imageBuffer;
    
    formData.append('key', apiKey);
    formData.append('source', imageData);
    formData.append('format', 'json');

    const response = await axios.post(
      'https://freeimage.host/api/1/upload',
      formData,
      {
        headers: formData.getHeaders(),
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      }
    );

    if (response.data && response.data.image && response.data.image.url) {
      return {
        success: true,
        url: response.data.image.url,
        displayUrl: response.data.image.display_url,
        thumb: response.data.image.thumb?.url,
        deleteUrl: response.data.image.delete_url
      };
    } else if (response.data && response.data.status_code !== 200) {
      throw new Error(response.data.error?.message || 'Upload failed');
    } else {
      throw new Error('Invalid response from FreeImage.host');
    }
  } catch (error) {
    console.error('Error uploading to FreeImage.host:', error.response?.data || error.message);
    throw new Error(`Failed to upload image: ${error.response?.data?.error?.message || error.message}`);
  }
}

/**
 * Main upload function - uses FreeImage.host
 */
async function uploadImage(imageBuffer, imageName = 'team-logo') {
  if (!process.env.FREEIMAGE_API_KEY) {
    throw new Error('FREEIMAGE_API_KEY not found in environment variables. Please set it in your .env file');
  }
  
  return await uploadToFreeImage(imageBuffer, imageName);
}

module.exports = {
  uploadImage,
  uploadToFreeImage
};
