import * as crypto from 'node:crypto'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as AWS from 'aws-sdk'
import * as Minio from 'minio'
import type {
  AWSCredentials,
  DownloadOptions,
  DownloadResult,
  ListOptions,
  ListResult,
  LocalCredentials,
  MinIOCredentials,
  SignedUrlOptions,
  SignedUrlResult,
  StorageConfiguration,
  UploadOptions,
  UploadResult,
} from '../types'

export class StorageService {
  private configuration: StorageConfiguration
  private s3Client?: AWS.S3
  private minioClient?: Minio.Client

  constructor(configuration: StorageConfiguration) {
    this.configuration = configuration
    this.initialize()
  }

  private initialize(): void {
    switch (this.configuration.provider.type) {
      case 'aws_s3':
        this.initializeAWS()
        break
      case 'minio':
        this.initializeMinIO()
        break
      case 'local':
        this.initializeLocal()
        break
      default:
        throw new Error(`Unsupported storage provider: ${this.configuration.provider.type}`)
    }
  }

  private initializeAWS(): void {
    const credentials = this.configuration.credentials as AWSCredentials

    AWS.config.update({
      accessKeyId: credentials.accessKeyId,
      secretAccessKey: credentials.secretAccessKey,
      region: credentials.region,
    })

    this.s3Client = new AWS.S3({
      endpoint: credentials.endpoint,
      s3ForcePathStyle: !!credentials.endpoint, // Needed for MinIO compatibility
    })
  }

  private initializeMinIO(): void {
    const credentials = this.configuration.credentials as MinIOCredentials

    this.minioClient = new Minio.Client({
      endPoint: credentials.endpoint,
      port: credentials.port || (credentials.useSSL ? 443 : 80),
      useSSL: credentials.useSSL || false,
      accessKey: credentials.accessKey,
      secretKey: credentials.secretKey,
    })
  }

  private initializeLocal(): void {
    const credentials = this.configuration.credentials as LocalCredentials

    // Ensure base directory exists
    if (!fs.existsSync(credentials.basePath)) {
      fs.mkdirSync(credentials.basePath, { recursive: true })
    }
  }

  async upload(
    content: Buffer | string | NodeJS.ReadableStream,
    options: UploadOptions = {}
  ): Promise<UploadResult> {
    const bucket = options.bucket || this.configuration.defaultBucket
    const filename = options.filename || this.generateFilename(options.originalName)
    const filePath = options.path ? `${options.path}/${filename}` : filename

    // Convert content to buffer for checksum calculation
    let buffer: Buffer
    if (Buffer.isBuffer(content)) {
      buffer = content
    } else if (typeof content === 'string') {
      buffer = Buffer.from(content)
    } else {
      // Handle streams
      buffer = await this.streamToBuffer(content)
    }

    // Validate file
    this.validateFile(buffer, options)

    const checksum = this.calculateChecksum(buffer)

    switch (this.configuration.provider.type) {
      case 'aws_s3':
        return await this.uploadToS3(buffer, bucket, filePath, options, checksum)
      case 'minio':
        return await this.uploadToMinIO(buffer, bucket, filePath, options, checksum)
      case 'local':
        return await this.uploadToLocal(buffer, filePath, options, checksum)
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private async uploadToS3(
    content: Buffer,
    bucket: string,
    key: string,
    options: UploadOptions,
    checksum: string
  ): Promise<UploadResult> {
    if (!this.s3Client) {
      throw new Error('S3 client not initialized')
    }

    const uploadParams: AWS.S3.PutObjectRequest = {
      Bucket: bucket,
      Key: key,
      Body: content,
      ContentType: options.contentType || 'application/octet-stream',
      Metadata: {
        ...options.metadata,
        checksum,
        uploadedAt: new Date().toISOString(),
      },
      ACL: options.isPublic ? 'public-read' : 'private',
    }

    if (options.tags && options.tags.length > 0) {
      uploadParams.Tagging = options.tags.map((tag) => `tag=${tag}`).join('&')
    }

    if (options.encrypt) {
      uploadParams.ServerSideEncryption = 'AES256'
    }

    if (options.expiresIn) {
      uploadParams.Expires = new Date(Date.now() + options.expiresIn * 1000)
    }

    const result = await this.s3Client.upload(uploadParams).promise()

    const publicUrl = options.isPublic ? result.Location : undefined
    const cdnUrl =
      this.configuration.cdnUrl && publicUrl
        ? publicUrl.replace(new URL(result.Location).origin, this.configuration.cdnUrl)
        : undefined

    return {
      id: this.generateFileId(),
      filename: path.basename(key),
      originalName: options.originalName || path.basename(key),
      path: key,
      bucket,
      size: content.length,
      mimeType: options.contentType || 'application/octet-stream',
      checksum,
      url: cdnUrl || result.Location,
      publicUrl: cdnUrl || publicUrl,
      expiresAt: options.expiresIn ? new Date(Date.now() + options.expiresIn * 1000) : undefined,
      metadata: options.metadata || {},
    }
  }

  private async uploadToMinIO(
    content: Buffer,
    bucket: string,
    key: string,
    options: UploadOptions,
    checksum: string
  ): Promise<UploadResult> {
    if (!this.minioClient) {
      throw new Error('MinIO client not initialized')
    }

    // Ensure bucket exists
    const bucketExists = await this.minioClient.bucketExists(bucket)
    if (!bucketExists) {
      await this.minioClient.makeBucket(bucket, this.configuration.region || '')
    }

    const metadata = {
      ...options.metadata,
      checksum,
      uploadedAt: new Date().toISOString(),
    }

    await this.minioClient.putObject(bucket, key, content, content.length, {
      'Content-Type': options.contentType || 'application/octet-stream',
      ...metadata,
    })

    // Set public policy if requested
    if (options.isPublic) {
      const policy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: '*',
            Action: 's3:GetObject',
            Resource: `arn:aws:s3:::${bucket}/${key}`,
          },
        ],
      }

      try {
        await this.minioClient.setBucketPolicy(bucket, JSON.stringify(policy))
      } catch (error) {
        console.warn('Failed to set public policy:', error)
      }
    }

    const url = await this.minioClient.presignedGetObject(bucket, key, 24 * 60 * 60) // 24 hours
    const publicUrl = options.isPublic ? url : undefined

    return {
      id: this.generateFileId(),
      filename: path.basename(key),
      originalName: options.originalName || path.basename(key),
      path: key,
      bucket,
      size: content.length,
      mimeType: options.contentType || 'application/octet-stream',
      checksum,
      url,
      publicUrl,
      expiresAt: options.expiresIn ? new Date(Date.now() + options.expiresIn * 1000) : undefined,
      metadata: options.metadata || {},
    }
  }

  private async uploadToLocal(
    content: Buffer,
    filePath: string,
    options: UploadOptions,
    checksum: string
  ): Promise<UploadResult> {
    const credentials = this.configuration.credentials as LocalCredentials
    const fullPath = path.join(credentials.basePath, filePath)
    const dir = path.dirname(fullPath)

    // Ensure directory exists
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }

    // Write file
    fs.writeFileSync(fullPath, content)

    const url = `${credentials.baseUrl}/${filePath}`

    return {
      id: this.generateFileId(),
      filename: path.basename(filePath),
      originalName: options.originalName || path.basename(filePath),
      path: filePath,
      bucket: 'local',
      size: content.length,
      mimeType: options.contentType || 'application/octet-stream',
      checksum,
      url,
      publicUrl: options.isPublic ? url : undefined,
      expiresAt: options.expiresIn ? new Date(Date.now() + options.expiresIn * 1000) : undefined,
      metadata: options.metadata || {},
    }
  }

  async download(filePath: string, options: DownloadOptions = {}): Promise<DownloadResult> {
    const bucket = options.bucket || this.configuration.defaultBucket

    switch (this.configuration.provider.type) {
      case 'aws_s3':
        return await this.downloadFromS3(bucket, filePath, options)
      case 'minio':
        return await this.downloadFromMinIO(bucket, filePath, options)
      case 'local':
        return await this.downloadFromLocal(filePath, options)
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private async downloadFromS3(
    bucket: string,
    key: string,
    options: DownloadOptions
  ): Promise<DownloadResult> {
    if (!this.s3Client) {
      throw new Error('S3 client not initialized')
    }

    const result = await this.s3Client
      .getObject({
        Bucket: bucket,
        Key: key,
      })
      .promise()

    const content = result.Body as Buffer

    return {
      content,
      contentType: result.ContentType || 'application/octet-stream',
      size: result.ContentLength || content.length,
      filename: options.filename || path.basename(key),
      lastModified: result.LastModified || new Date(),
    }
  }

  private async downloadFromMinIO(
    bucket: string,
    key: string,
    options: DownloadOptions
  ): Promise<DownloadResult> {
    if (!this.minioClient) {
      throw new Error('MinIO client not initialized')
    }

    const stream = await this.minioClient.getObject(bucket, key)
    const content = await this.streamToBuffer(stream)

    const stat = await this.minioClient.statObject(bucket, key)

    return {
      content,
      contentType: stat.metaData?.['content-type'] || 'application/octet-stream',
      size: stat.size,
      filename: options.filename || path.basename(key),
      lastModified: stat.lastModified,
    }
  }

  private async downloadFromLocal(
    filePath: string,
    options: DownloadOptions
  ): Promise<DownloadResult> {
    const credentials = this.configuration.credentials as LocalCredentials
    const fullPath = path.join(credentials.basePath, filePath)

    if (!fs.existsSync(fullPath)) {
      throw new Error(`File not found: ${filePath}`)
    }

    const content = fs.readFileSync(fullPath)
    const stats = fs.statSync(fullPath)

    return {
      content,
      contentType: this.getMimeType(fullPath),
      size: stats.size,
      filename: options.filename || path.basename(filePath),
      lastModified: stats.mtime,
    }
  }

  async getSignedUrl(filePath: string, options: SignedUrlOptions): Promise<SignedUrlResult> {
    const bucket = this.configuration.defaultBucket

    switch (this.configuration.provider.type) {
      case 'aws_s3':
        return await this.getS3SignedUrl(bucket, filePath, options)
      case 'minio':
        return await this.getMinIOSignedUrl(bucket, filePath, options)
      case 'local':
        return await this.getLocalSignedUrl(filePath, options)
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private async getS3SignedUrl(
    bucket: string,
    key: string,
    options: SignedUrlOptions
  ): Promise<SignedUrlResult> {
    if (!this.s3Client) {
      throw new Error('S3 client not initialized')
    }

    const operation = options.operation === 'read' ? 'getObject' : 'putObject'
    const params: unknown = {
      Bucket: bucket,
      Key: key,
      Expires: options.expiresIn,
    }

    if (options.operation === 'write') {
      if (options.contentType) {
        params.ContentType = options.contentType
      }
      if (options.contentLength) {
        params.ContentLength = options.contentLength
      }
      if (options.metadata) {
        params.Metadata = options.metadata
      }
    }

    const url = await this.s3Client.getSignedUrlPromise(operation, params)

    return {
      url,
      expiresAt: new Date(Date.now() + options.expiresIn * 1000),
    }
  }

  private async getMinIOSignedUrl(
    bucket: string,
    key: string,
    options: SignedUrlOptions
  ): Promise<SignedUrlResult> {
    if (!this.minioClient) {
      throw new Error('MinIO client not initialized')
    }

    let url: string

    if (options.operation === 'read') {
      url = await this.minioClient.presignedGetObject(bucket, key, options.expiresIn)
    } else {
      url = await this.minioClient.presignedPutObject(bucket, key, options.expiresIn)
    }

    return {
      url,
      expiresAt: new Date(Date.now() + options.expiresIn * 1000),
    }
  }

  private async getLocalSignedUrl(
    filePath: string,
    options: SignedUrlOptions
  ): Promise<SignedUrlResult> {
    // For local storage, we'll generate a token-based URL
    const credentials = this.configuration.credentials as LocalCredentials
    const token = this.generateSecureToken()
    const expiresAt = new Date(Date.now() + options.expiresIn * 1000)

    // TODO: Store token with expiration in cache/database

    const url = `${credentials.baseUrl}/signed/${token}/${filePath}`

    return {
      url,
      expiresAt,
    }
  }

  async delete(filePath: string, bucket?: string): Promise<void> {
    const targetBucket = bucket || this.configuration.defaultBucket

    switch (this.configuration.provider.type) {
      case 'aws_s3':
        await this.deleteFromS3(targetBucket, filePath)
        break
      case 'minio':
        await this.deleteFromMinIO(targetBucket, filePath)
        break
      case 'local':
        await this.deleteFromLocal(filePath)
        break
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private async deleteFromS3(bucket: string, key: string): Promise<void> {
    if (!this.s3Client) {
      throw new Error('S3 client not initialized')
    }

    await this.s3Client
      .deleteObject({
        Bucket: bucket,
        Key: key,
      })
      .promise()
  }

  private async deleteFromMinIO(bucket: string, key: string): Promise<void> {
    if (!this.minioClient) {
      throw new Error('MinIO client not initialized')
    }

    await this.minioClient.removeObject(bucket, key)
  }

  private async deleteFromLocal(filePath: string): Promise<void> {
    const credentials = this.configuration.credentials as LocalCredentials
    const fullPath = path.join(credentials.basePath, filePath)

    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath)
    }
  }

  async list(options: ListOptions = {}): Promise<ListResult> {
    const bucket = options.bucket || this.configuration.defaultBucket

    switch (this.configuration.provider.type) {
      case 'aws_s3':
        return await this.listS3Objects(bucket, options)
      case 'minio':
        return await this.listMinIOObjects(bucket, options)
      case 'local':
        return await this.listLocalFiles(options)
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private async listS3Objects(bucket: string, options: ListOptions): Promise<ListResult> {
    if (!this.s3Client) {
      throw new Error('S3 client not initialized')
    }

    const params: AWS.S3.ListObjectsV2Request = {
      Bucket: bucket,
      Prefix: options.prefix,
      Delimiter: options.delimiter,
      MaxKeys: options.maxKeys,
      ContinuationToken: options.continuationToken,
    }

    const result = await this.s3Client.listObjectsV2(params).promise()

    return {
      files: (result.Contents || [])
        .filter((obj) => obj.Key && obj.Size !== undefined && obj.LastModified && obj.ETag)
        .map((obj) => ({
          key: obj.Key as string,
          size: obj.Size as number,
          lastModified: obj.LastModified as Date,
          etag: obj.ETag as string,
          storageClass: obj.StorageClass,
        })),
      folders: (result.CommonPrefixes || [])
        .filter((prefix) => prefix.Prefix)
        .map((prefix) => prefix.Prefix as string),
      continuationToken: result.NextContinuationToken,
      isTruncated: result.IsTruncated || false,
    }
  }

  private async listMinIOObjects(bucket: string, options: ListOptions): Promise<ListResult> {
    if (!this.minioClient) {
      throw new Error('MinIO client not initialized')
    }

    return new Promise((resolve, reject) => {
      const files: unknown[] = []
      const folders: string[] = []

      const stream = this.minioClient?.listObjects(
        bucket,
        options.prefix,
        options.recursive || false
      )

      stream.on('data', (obj) => {
        if (obj.name.endsWith('/')) {
          folders.push(obj.name)
        } else {
          files.push({
            key: obj.name,
            size: obj.size,
            lastModified: obj.lastModified,
            etag: obj.etag,
          })
        }
      })

      stream.on('end', () => {
        resolve({
          files,
          folders,
          isTruncated: false,
        })
      })

      stream.on('error', reject)
    })
  }

  private async listLocalFiles(options: ListOptions): Promise<ListResult> {
    const credentials = this.configuration.credentials as LocalCredentials
    const basePath = options.prefix
      ? path.join(credentials.basePath, options.prefix)
      : credentials.basePath

    if (!fs.existsSync(basePath)) {
      return { files: [], folders: [], isTruncated: false }
    }

    const items = fs.readdirSync(basePath, { withFileTypes: true })
    const files: unknown[] = []
    const folders: string[] = []

    for (const item of items) {
      const fullPath = path.join(basePath, item.name)
      const relativePath = path.relative(credentials.basePath, fullPath)

      if (item.isDirectory()) {
        folders.push(`${relativePath}/`)
      } else {
        const stats = fs.statSync(fullPath)
        files.push({
          key: relativePath,
          size: stats.size,
          lastModified: stats.mtime,
          etag: this.calculateChecksum(fs.readFileSync(fullPath)),
        })
      }
    }

    return { files, folders, isTruncated: false }
  }

  // Utility methods
  private validateFile(content: Buffer, options: UploadOptions): void {
    // Check file size
    if (options.maxSize && content.length > options.maxSize) {
      throw new Error(`File size exceeds maximum allowed: ${options.maxSize} bytes`)
    }

    // Check file type
    if (options.allowedTypes && options.allowedTypes.length > 0) {
      const mimeType = options.contentType || this.getMimeType(options.filename || '')
      const isAllowed = options.allowedTypes.some((type) =>
        mimeType.startsWith(type.replace('*', ''))
      )

      if (!isAllowed) {
        throw new Error(`File type not allowed: ${mimeType}`)
      }
    }
  }

  private calculateChecksum(content: Buffer): string {
    return crypto.createHash('md5').update(content).digest('hex')
  }

  private generateFilename(originalName?: string): string {
    const timestamp = Date.now()
    const random = Math.random().toString(36).substr(2, 9)
    const extension = originalName ? path.extname(originalName) : ''

    return `${timestamp}_${random}${extension}`
  }

  private generateFileId(): string {
    return `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  private generateSecureToken(): string {
    return crypto.randomBytes(32).toString('hex')
  }

  private async streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = []

      stream.on('data', (chunk) => {
        chunks.push(chunk)
      })

      stream.on('end', () => {
        resolve(Buffer.concat(chunks))
      })

      stream.on('error', reject)
    })
  }

  private getMimeType(filename: string): string {
    const ext = path.extname(filename).toLowerCase()
    const mimeTypes: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.xls': 'application/vnd.ms-excel',
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.txt': 'text/plain',
      '.csv': 'text/csv',
      '.zip': 'application/zip',
      '.mp4': 'video/mp4',
      '.mp3': 'audio/mpeg',
    }

    return mimeTypes[ext] || 'application/octet-stream'
  }

  async testConnection(): Promise<boolean> {
    try {
      switch (this.configuration.provider.type) {
        case 'aws_s3':
          if (!this.s3Client) return false
          await this.s3Client.headBucket({ Bucket: this.configuration.defaultBucket }).promise()
          return true

        case 'minio':
          if (!this.minioClient) return false
          await this.minioClient.bucketExists(this.configuration.defaultBucket)
          return true

        case 'local': {
          const credentials = this.configuration.credentials as LocalCredentials
          return fs.existsSync(credentials.basePath)
        }

        default:
          return false
      }
    } catch (error) {
      console.error('Storage connection test failed:', error)
      return false
    }
  }

  getProviderInfo() {
    return {
      name: this.configuration.provider.name,
      type: this.configuration.provider.type,
      defaultBucket: this.configuration.defaultBucket,
      cdnUrl: this.configuration.cdnUrl,
    }
  }
}
