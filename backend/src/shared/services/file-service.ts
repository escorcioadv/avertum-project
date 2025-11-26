// Serviço de Gestão de Arquivos

import crypto from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'

export interface FileUploadResult {
  filename: string
  originalName: string
  mimeType: string
  size: number
  url: string
  hash: string
}

export interface FileConfig {
  maxSize: number // bytes
  allowedTypes: string[]
  storagePath: string
  urlPrefix: string
}

// Default configuration
const DEFAULT_CONFIG: FileConfig = {
  maxSize: 10 * 1024 * 1024, // 10MB
  allowedTypes: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  storagePath: process.env.UPLOAD_PATH || './uploads',
  urlPrefix: process.env.FILE_URL_PREFIX || '/files',
}

class FileService {
  private config: FileConfig

  constructor(config: Partial<FileConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.ensureStorageDirectory()
  }

  /**
   * Upload file to storage
   */
  async uploadFile(file: Express.Multer.File, category: string = 'general'): Promise<string> {
    try {
      // Validate file
      this.validateFile(file)

      // Generate unique filename
      const fileHash = crypto.createHash('md5').update(file.buffer).digest('hex')
      const ext = path.extname(file.originalname)
      const filename = `${fileHash}_${Date.now()}${ext}`

      // Create category directory
      const categoryPath = path.join(this.config.storagePath, category)
      await this.ensureDirectory(categoryPath)

      // Save file
      const filePath = path.join(categoryPath, filename)
      await fs.writeFile(filePath, file.buffer)

      // Return file URL
      return `${this.config.urlPrefix}/${category}/${filename}`
    } catch (error) {
      console.error('File upload error:', error)
      throw new Error('Failed to upload file')
    }
  }

  /**
   * Upload multiple files
   */
  async uploadFiles(files: Express.Multer.File[], category: string = 'general'): Promise<string[]> {
    const uploadPromises = files.map((file) => this.uploadFile(file, category))
    return Promise.all(uploadPromises)
  }

  /**
   * Generate file URL for serving
   */
  generateFileUrl(filename: string, category: string = 'general'): string {
    return `${this.config.urlPrefix}/${category}/${filename}`
  }

  /**
   * Delete file from storage
   */
  async deleteFile(fileUrl: string): Promise<void> {
    try {
      // Extract path from URL
      const urlPath = fileUrl.replace(this.config.urlPrefix, '')
      const filePath = path.join(this.config.storagePath, urlPath)

      // Check if file exists and delete
      try {
        await fs.access(filePath)
        await fs.unlink(filePath)
      } catch (_error) {
        // File doesn't exist, ignore
      }
    } catch (error) {
      console.error('File deletion error:', error)
      throw new Error('Failed to delete file')
    }
  }

  /**
   * Get file info
   */
  async getFileInfo(fileUrl: string): Promise<{ size: number; mimeType: string } | null> {
    try {
      const urlPath = fileUrl.replace(this.config.urlPrefix, '')
      const filePath = path.join(this.config.storagePath, urlPath)

      const stats = await fs.stat(filePath)
      const ext = path.extname(filePath).toLowerCase()

      // Simple MIME type detection based on extension
      const mimeTypes: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.pdf': 'application/pdf',
        '.txt': 'text/plain',
        '.doc': 'application/msword',
        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }

      return {
        size: stats.size,
        mimeType: mimeTypes[ext] || 'application/octet-stream',
      }
    } catch (_error) {
      return null
    }
  }

  /**
   * Validate uploaded file
   */
  private validateFile(file: Express.Multer.File): void {
    // Check file size
    if (file.size > this.config.maxSize) {
      throw new Error(`File too large. Maximum size: ${this.config.maxSize / 1024 / 1024}MB`)
    }

    // Check file type
    if (!this.config.allowedTypes.includes(file.mimetype)) {
      throw new Error(`File type not allowed: ${file.mimetype}`)
    }

    // Check for malicious content (basic check)
    if (this.containsMaliciousContent(file)) {
      throw new Error('File contains potentially malicious content')
    }
  }

  /**
   * Basic malicious content detection
   */
  private containsMaliciousContent(file: Express.Multer.File): boolean {
    const content = file.buffer.toString('utf8', 0, Math.min(1024, file.buffer.length))

    // Check for common malicious patterns
    const maliciousPatterns = [
      /<script/i,
      /javascript:/i,
      /vbscript:/i,
      /onload=/i,
      /onerror=/i,
      /%3C%73%63%72%69%70%74/i, // URL encoded <script
    ]

    return maliciousPatterns.some((pattern) => pattern.test(content))
  }

  /**
   * Ensure storage directory exists
   */
  private async ensureStorageDirectory(): Promise<void> {
    await this.ensureDirectory(this.config.storagePath)
  }

  /**
   * Ensure directory exists
   */
  private async ensureDirectory(dirPath: string): Promise<void> {
    try {
      await fs.access(dirPath)
    } catch {
      await fs.mkdir(dirPath, { recursive: true })
    }
  }

  /**
   * Clean up old files (utility method)
   */
  async cleanupOldFiles(olderThanDays: number = 30): Promise<number> {
    let deletedCount = 0
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)

    try {
      const categories = await fs.readdir(this.config.storagePath)

      for (const category of categories) {
        const categoryPath = path.join(this.config.storagePath, category)
        const stat = await fs.stat(categoryPath)

        if (stat.isDirectory()) {
          const files = await fs.readdir(categoryPath)

          for (const file of files) {
            const filePath = path.join(categoryPath, file)
            const fileStat = await fs.stat(filePath)

            if (fileStat.mtime < cutoffDate) {
              await fs.unlink(filePath)
              deletedCount++
            }
          }
        }
      }
    } catch (error) {
      console.error('Cleanup error:', error)
    }

    return deletedCount
  }
}

// Export singleton instance and functions
const fileService = new FileService()

export const uploadFile = (file: Express.Multer.File, category?: string) =>
  fileService.uploadFile(file, category)

export const uploadFiles = (files: Express.Multer.File[], category?: string) =>
  fileService.uploadFiles(files, category)

export const generateFileUrl = (filename: string, category?: string) =>
  fileService.generateFileUrl(filename, category)

export const deleteFile = (fileUrl: string) => fileService.deleteFile(fileUrl)

export const getFileInfo = (fileUrl: string) => fileService.getFileInfo(fileUrl)

export { fileService }
