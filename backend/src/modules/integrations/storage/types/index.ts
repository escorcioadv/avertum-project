export interface StorageProvider {
  name: string
  type: 'aws_s3' | 'minio' | 'local'
}

export interface StorageConfiguration {
  provider: StorageProvider
  credentials: AWSCredentials | MinIOCredentials | LocalCredentials
  defaultBucket: string
  region?: string
  endpoint?: string
  useSSL?: boolean
  cdnUrl?: string
}

export interface AWSCredentials {
  accessKeyId: string
  secretAccessKey: string
  region: string
  endpoint?: string // For S3-compatible services
}

export interface MinIOCredentials {
  accessKey: string
  secretKey: string
  endpoint: string
  port?: number
  useSSL?: boolean
}

export interface LocalCredentials {
  basePath: string
  baseUrl: string
}

export interface StorageFile {
  id: string
  tenantId: string
  originalName: string
  filename: string
  path: string
  bucket: string
  size: number
  mimeType: string
  checksum: string
  metadata: Record<string, unknown>
  isPublic: boolean
  createdAt: Date
  updatedAt: Date
  expiresAt?: Date
  tags: string[]
}

export interface UploadOptions {
  bucket?: string
  path?: string
  filename?: string
  contentType?: string
  metadata?: Record<string, unknown>
  isPublic?: boolean
  expiresIn?: number // seconds
  tags?: string[]
  encrypt?: boolean
  allowedTypes?: string[]
  maxSize?: number
}

export interface UploadResult {
  id: string
  filename: string
  originalName: string
  path: string
  bucket: string
  size: number
  mimeType: string
  checksum: string
  url: string
  publicUrl?: string
  expiresAt?: Date
  metadata: Record<string, unknown>
}

export interface DownloadOptions {
  bucket?: string
  disposition?: 'inline' | 'attachment'
  filename?: string
  expiresIn?: number // For signed URLs
}

export interface DownloadResult {
  content: Buffer
  contentType: string
  size: number
  filename: string
  lastModified: Date
}

export interface SignedUrlOptions {
  expiresIn: number // seconds
  operation: 'read' | 'write'
  contentType?: string
  contentLength?: number
  metadata?: Record<string, unknown>
}

export interface SignedUrlResult {
  url: string
  expiresAt: Date
  fields?: Record<string, string> // For POST uploads
}

export interface ListOptions {
  bucket?: string
  prefix?: string
  delimiter?: string
  maxKeys?: number
  continuationToken?: string
  recursive?: boolean
}

export interface ListResult {
  files: {
    key: string
    size: number
    lastModified: Date
    etag: string
    storageClass?: string
  }[]
  folders: string[]
  continuationToken?: string
  isTruncated: boolean
}

export interface CopyOptions {
  sourceBucket?: string
  destinationBucket?: string
  destinationPath?: string
  metadata?: Record<string, unknown>
  preserveMetadata?: boolean
}

export interface StorageStats {
  totalFiles: number
  totalSize: number
  filesByType: Record<string, number>
  sizeByType: Record<string, number>
  averageFileSize: number
  oldestFile: Date
  newestFile: Date
}

export interface CleanupOptions {
  bucket?: string
  prefix?: string
  olderThan: Date
  dryRun?: boolean
  batchSize?: number
  excludePatterns?: string[]
}

export interface CleanupResult {
  deletedCount: number
  deletedSize: number
  errors: string[]
  dryRun: boolean
}

export interface BucketInfo {
  name: string
  createdAt: Date
  region?: string
  isPublic: boolean
  versioningEnabled: boolean
  encryptionEnabled: boolean
  lifecycleRules: LifecycleRule[]
}

export interface LifecycleRule {
  id: string
  status: 'enabled' | 'disabled'
  prefix?: string
  tags?: Record<string, string>
  transitions: {
    days: number
    storageClass: string
  }[]
  expiration?: {
    days: number
  }
  noncurrentVersionExpiration?: {
    days: number
  }
}

export interface MultipartUpload {
  uploadId: string
  key: string
  bucket: string
  parts: UploadPart[]
  createdAt: Date
  expiresAt: Date
}

export interface UploadPart {
  partNumber: number
  etag: string
  size: number
  lastModified: Date
}

export interface MultipartUploadOptions {
  partSize?: number // bytes
  concurrency?: number
  contentType?: string
  metadata?: Record<string, unknown>
  tags?: string[]
}

export interface CDNConfiguration {
  provider: 'cloudfront' | 'cloudflare' | 'custom'
  domain: string
  distributionId?: string
  apiKey?: string
  zoneId?: string
  cacheTtl?: number
  invalidationEnabled?: boolean
}

export interface CDNInvalidation {
  id: string
  paths: string[]
  status: 'in_progress' | 'completed' | 'failed'
  createdAt: Date
  completedAt?: Date
  error?: string
}

export interface FileTransformation {
  type: 'image_resize' | 'image_compress' | 'pdf_compress' | 'video_transcode'
  options: Record<string, unknown>
  outputFormat?: string
  quality?: number
}

export interface TransformationResult {
  originalFile: StorageFile
  transformedFile: StorageFile
  transformation: FileTransformation
  savings?: {
    originalSize: number
    newSize: number
    compressionRatio: number
  }
}

export interface StorageEvent {
  id: string
  type: 'file_uploaded' | 'file_downloaded' | 'file_deleted' | 'file_moved' | 'file_copied'
  fileId: string
  tenantId: string
  userId?: string
  details: Record<string, unknown>
  timestamp: Date
  ipAddress?: string
  userAgent?: string
}

export interface AccessLog {
  id: string
  fileId: string
  tenantId: string
  userId?: string
  action: 'upload' | 'download' | 'view' | 'delete' | 'share'
  method: string
  path: string
  statusCode: number
  responseTime: number
  bytes: number
  timestamp: Date
  ipAddress: string
  userAgent: string
  referer?: string
}

export interface QuotaLimits {
  maxFiles: number
  maxStorage: number // bytes
  maxFileSize: number // bytes
  allowedTypes: string[]
  dailyUploadLimit: number // bytes
  dailyDownloadLimit: number // bytes
}

export interface QuotaUsage {
  files: number
  storage: number // bytes
  dailyUploads: number // bytes
  dailyDownloads: number // bytes
  lastReset: Date
}

export interface FileShare {
  id: string
  fileId: string
  tenantId: string
  createdBy: string
  type: 'public' | 'private' | 'password'
  token: string
  password?: string
  expiresAt?: Date
  maxDownloads?: number
  downloadCount: number
  allowedIPs?: string[]
  createdAt: Date
  lastAccessedAt?: Date
}
