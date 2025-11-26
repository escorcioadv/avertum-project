import type { CleanupOptions, CleanupResult, LifecycleRule, StorageStats } from '../types'
import type { StorageService } from './storage-service'

export class StorageCleanupService {
  private storageService: StorageService

  constructor(storageService: StorageService) {
    this.storageService = storageService
  }

  async cleanupExpiredFiles(options: CleanupOptions): Promise<CleanupResult> {
    console.log(`Starting cleanup for files older than ${options.olderThan.toISOString()}`)

    const result: CleanupResult = {
      deletedCount: 0,
      deletedSize: 0,
      errors: [],
      dryRun: options.dryRun || false,
    }

    try {
      const files = await this.findExpiredFiles(options)

      console.log(`Found ${files.length} expired files to clean up`)

      const batchSize = options.batchSize || 100

      for (let i = 0; i < files.length; i += batchSize) {
        const batch = files.slice(i, i + batchSize)
        await this.processBatch(batch, options, result)

        // Add delay between batches to avoid overwhelming the storage service
        if (i + batchSize < files.length) {
          await this.sleep(1000)
        }
      }

      console.log(
        `Cleanup completed: ${result.deletedCount} files deleted, ${this.formatBytes(result.deletedSize)} freed`
      )
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      result.errors.push(`Cleanup failed: ${errorMessage}`)
      console.error('Cleanup failed:', error)
    }

    return result
  }

  private async findExpiredFiles(
    options: CleanupOptions
  ): Promise<Array<{ key: string; size: number; lastModified: Date }>> {
    const expiredFiles: Array<{ key: string; size: number; lastModified: Date }> = []

    try {
      const listResult = await this.storageService.list({
        bucket: options.bucket,
        prefix: options.prefix,
        recursive: true,
      })

      for (const file of listResult.files) {
        // Check if file is expired
        if (file.lastModified < options.olderThan) {
          // Check if file matches exclude patterns
          if (this.shouldExcludeFile(file.key, options.excludePatterns)) {
            continue
          }

          expiredFiles.push({
            key: file.key,
            size: file.size,
            lastModified: file.lastModified,
          })
        }
      }
    } catch (error) {
      console.error('Error finding expired files:', error)
      throw error
    }

    return expiredFiles
  }

  private async processBatch(
    files: Array<{ key: string; size: number; lastModified: Date }>,
    options: CleanupOptions,
    result: CleanupResult
  ): Promise<void> {
    for (const file of files) {
      try {
        if (!options.dryRun) {
          await this.storageService.delete(file.key, options.bucket)
        }

        result.deletedCount++
        result.deletedSize += file.size

        console.log(
          `${options.dryRun ? '[DRY RUN] Would delete' : 'Deleted'}: ${file.key} (${this.formatBytes(file.size)})`
        )
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        result.errors.push(`Failed to delete ${file.key}: ${errorMessage}`)
        console.error(`Failed to delete ${file.key}:`, error)
      }
    }
  }

  private shouldExcludeFile(filePath: string, excludePatterns?: string[]): boolean {
    if (!excludePatterns || excludePatterns.length === 0) {
      return false
    }

    return excludePatterns.some((pattern) => {
      // Convert glob pattern to regex
      const regex = new RegExp(
        pattern.replace(/\./g, '\\.').replace(/\*/g, '.*').replace(/\?/g, '.')
      )

      return regex.test(filePath)
    })
  }

  async cleanupTempFiles(tenantId?: string): Promise<CleanupResult> {
    const tempPrefix = tenantId ? `temp/${tenantId}/` : 'temp/'
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

    return await this.cleanupExpiredFiles({
      prefix: tempPrefix,
      olderThan: oneDayAgo,
      batchSize: 50,
    })
  }

  async cleanupUploadedFiles(tenantId: string, days: number = 90): Promise<CleanupResult> {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    const prefix = `uploads/${tenantId}/`

    return await this.cleanupExpiredFiles({
      prefix,
      olderThan: cutoffDate,
      excludePatterns: ['**/important/**', '**/contracts/**', '**/signatures/**'],
    })
  }

  async getStorageStats(tenantId?: string): Promise<StorageStats> {
    const prefix = tenantId ? `${tenantId}/` : undefined

    try {
      const listResult = await this.storageService.list({
        prefix,
        recursive: true,
      })

      const stats: StorageStats = {
        totalFiles: 0,
        totalSize: 0,
        filesByType: {},
        sizeByType: {},
        averageFileSize: 0,
        oldestFile: new Date(),
        newestFile: new Date(0),
      }

      for (const file of listResult.files) {
        stats.totalFiles++
        stats.totalSize += file.size

        // Update oldest/newest files
        if (file.lastModified < stats.oldestFile) {
          stats.oldestFile = file.lastModified
        }
        if (file.lastModified > stats.newestFile) {
          stats.newestFile = file.lastModified
        }

        // Group by file type
        const extension = this.getFileExtension(file.key)
        const type = this.getFileTypeCategory(extension)

        stats.filesByType[type] = (stats.filesByType[type] || 0) + 1
        stats.sizeByType[type] = (stats.sizeByType[type] || 0) + file.size
      }

      stats.averageFileSize = stats.totalFiles > 0 ? stats.totalSize / stats.totalFiles : 0

      return stats
    } catch (error) {
      console.error('Error getting storage stats:', error)
      throw error
    }
  }

  async optimizeStorage(tenantId: string): Promise<{
    duplicatesRemoved: number
    sizeOptimized: number
    errors: string[]
  }> {
    const result = {
      duplicatesRemoved: 0,
      sizeOptimized: 0,
      errors: [],
    }

    try {
      // Find duplicate files
      const duplicates = await this.findDuplicateFiles(tenantId)

      for (const duplicateGroup of duplicates) {
        try {
          // Keep the newest file, delete the rest
          const sorted = duplicateGroup.sort(
            (a, b) => b.lastModified.getTime() - a.lastModified.getTime()
          )
          const toDelete = sorted.slice(1)

          for (const file of toDelete) {
            await this.storageService.delete(file.key)
            result.duplicatesRemoved++
            result.sizeOptimized += file.size
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error)
          result.errors.push(`Failed to remove duplicates: ${errorMessage}`)
        }
      }

      console.log(
        `Storage optimization completed: ${result.duplicatesRemoved} duplicates removed, ${this.formatBytes(result.sizeOptimized)} freed`
      )
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      result.errors.push(`Storage optimization failed: ${errorMessage}`)
      console.error('Storage optimization failed:', error)
    }

    return result
  }

  private async findDuplicateFiles(
    tenantId: string
  ): Promise<Array<Array<{ key: string; size: number; checksum: string; lastModified: Date }>>> {
    const prefix = `${tenantId}/`
    const filesByChecksum = new Map<
      string,
      Array<{ key: string; size: number; checksum: string; lastModified: Date }>
    >()

    try {
      const listResult = await this.storageService.list({
        prefix,
        recursive: true,
      })

      // Group files by checksum (would need to be stored in metadata or calculated)
      for (const file of listResult.files) {
        // For now, we'll use etag as a proxy for checksum
        const checksum = file.etag

        if (!filesByChecksum.has(checksum)) {
          filesByChecksum.set(checksum, [])
        }

        filesByChecksum.get(checksum)?.push({
          key: file.key,
          size: file.size,
          checksum,
          lastModified: file.lastModified,
        })
      }

      // Return groups with more than one file
      return Array.from(filesByChecksum.values()).filter((group) => group.length > 1)
    } catch (error) {
      console.error('Error finding duplicate files:', error)
      throw error
    }
  }

  async scheduleCleanup(
    tenantId: string,
    schedule: {
      tempFiles: boolean
      oldFiles: { enabled: boolean; days: number }
      duplicates: boolean
    }
  ): Promise<void> {
    console.log(`Scheduling cleanup for tenant ${tenantId}`)

    // TODO: Implement with a job scheduler like Bull or Agenda

    if (schedule.tempFiles) {
      // Schedule daily temp file cleanup
      console.log('Scheduled daily temp file cleanup')
    }

    if (schedule.oldFiles.enabled) {
      // Schedule periodic old file cleanup
      console.log(`Scheduled old file cleanup (${schedule.oldFiles.days} days)`)
    }

    if (schedule.duplicates) {
      // Schedule weekly duplicate removal
      console.log('Scheduled weekly duplicate removal')
    }
  }

  async createLifecycleRules(rules: LifecycleRule[]): Promise<void> {
    // TODO: Implement lifecycle rules for AWS S3 or MinIO
    console.log('Creating lifecycle rules:', rules)

    // This would configure automatic transitions and deletions
    // based on file age, storage class, etc.
  }

  private getFileExtension(filename: string): string {
    const lastDot = filename.lastIndexOf('.')
    return lastDot >= 0 ? filename.slice(lastDot + 1).toLowerCase() : ''
  }

  private getFileTypeCategory(extension: string): string {
    const categories: Record<string, string> = {
      // Images
      jpg: 'images',
      jpeg: 'images',
      png: 'images',
      gif: 'images',
      bmp: 'images',
      webp: 'images',
      svg: 'images',

      // Documents
      pdf: 'documents',
      doc: 'documents',
      docx: 'documents',
      xls: 'documents',
      xlsx: 'documents',
      ppt: 'documents',
      pptx: 'documents',
      txt: 'documents',
      rtf: 'documents',

      // Archives
      zip: 'archives',
      rar: 'archives',
      tar: 'archives',
      gz: 'archives',
      '7z': 'archives',

      // Media
      mp4: 'media',
      avi: 'media',
      mov: 'media',
      wmv: 'media',
      mp3: 'media',
      wav: 'media',
      flac: 'media',
    }

    return categories[extension] || 'other'
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes'

    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))

    return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  // Monitor storage usage and send alerts
  async monitorStorageUsage(
    tenantId: string,
    limits: {
      maxSize: number
      maxFiles: number
      alertThreshold: number // percentage
    }
  ): Promise<{
    currentUsage: StorageStats
    percentageUsed: number
    alertTriggered: boolean
    recommendedActions: string[]
  }> {
    const currentUsage = await this.getStorageStats(tenantId)
    const sizePercentage = (currentUsage.totalSize / limits.maxSize) * 100
    const filesPercentage = (currentUsage.totalFiles / limits.maxFiles) * 100
    const percentageUsed = Math.max(sizePercentage, filesPercentage)

    const alertTriggered = percentageUsed >= limits.alertThreshold
    const recommendedActions: string[] = []

    if (percentageUsed >= 80) {
      recommendedActions.push('Consider upgrading storage plan')
    }

    if (percentageUsed >= 70) {
      recommendedActions.push('Clean up temporary files')
      recommendedActions.push('Remove duplicate files')
    }

    if (currentUsage.filesByType.other > currentUsage.totalFiles * 0.2) {
      recommendedActions.push('Review and organize miscellaneous files')
    }

    return {
      currentUsage,
      percentageUsed,
      alertTriggered,
      recommendedActions,
    }
  }
}
