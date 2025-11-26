import { FastifyInstance } from 'fastify';
import { GoogleDriveService } from '../services/google-drive-service';
import { OneDriveService } from '../services/onedrive-service';
import { requireAuth } from '@/plugins/auth-plugin';
import { requireTenant } from '@/plugins/tenant-plugin';

interface DriveAuthBody {
  code: string;
}

interface DriveUploadBody {
  fileName: string;
  fileContent: string; // base64 encoded
  mimeType: string;
}

export async function driveRoutes(fastify: FastifyInstance) {
  // Google Drive OAuth flow
  fastify.get('/integrations/drive/google/auth', async (request, reply) => {
    try {
      const googleDriveService = new GoogleDriveService({
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        redirectUri: process.env.GOOGLE_REDIRECT_URI!
      });

      const authUrl = googleDriveService.generateAuthUrl();

      return { authUrl };
    } catch (error) {
      fastify.log.error('Error generating Google Drive auth URL:', error);
      return reply.status(500).send({ error: 'Failed to generate auth URL' });
    }
  });

  // Google Drive OAuth callback
  fastify.post<{ Body: DriveAuthBody }>('/integrations/drive/google/callback', {
    preHandler: [requireAuth(), requireTenant()]
  }, async (request, reply) => {
    try {
      const { code } = request.body;
      const userId = request.user.id;
      const tenantId = request.tenant.id;

      const googleDriveService = new GoogleDriveService({
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        redirectUri: process.env.GOOGLE_REDIRECT_URI!
      });

      const tokens = await googleDriveService.exchangeCodeForTokens(code);

      // Store tokens in database (should be encrypted)
      await fastify.prisma.tenantIntegration.upsert({
        where: {
          tenantId_provider: {
            tenantId,
            provider: 'GOOGLE_DRIVE'
          }
        },
        update: {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          isActive: true,
          updatedAt: new Date()
        },
        create: {
          tenantId,
          provider: 'GOOGLE_DRIVE',
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          isActive: true,
          configuredBy: userId
        }
      });

      return { success: true, message: 'Google Drive connected successfully' };
    } catch (error) {
      fastify.log.error('Error processing Google Drive callback:', error);
      return reply.status(500).send({ error: 'Failed to connect Google Drive' });
    }
  });

  // OneDrive OAuth flow
  fastify.get('/integrations/drive/onedrive/auth', async (request, reply) => {
    try {
      const oneDriveService = new OneDriveService({
        clientId: process.env.MICROSOFT_CLIENT_ID!,
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET!,
        redirectUri: process.env.MICROSOFT_REDIRECT_URI!,
        tenantId: process.env.MICROSOFT_TENANT_ID
      });

      const authUrl = await oneDriveService.generateAuthUrl();

      return { authUrl };
    } catch (error) {
      fastify.log.error('Error generating OneDrive auth URL:', error);
      return reply.status(500).send({ error: 'Failed to generate auth URL' });
    }
  });

  // OneDrive OAuth callback
  fastify.post<{ Body: DriveAuthBody }>('/integrations/drive/onedrive/callback', {
    preHandler: [requireAuth(), requireTenant()]
  }, async (request, reply) => {
    try {
      const { code } = request.body;
      const userId = request.user.id;
      const tenantId = request.tenant.id;

      const oneDriveService = new OneDriveService({
        clientId: process.env.MICROSOFT_CLIENT_ID!,
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET!,
        redirectUri: process.env.MICROSOFT_REDIRECT_URI!,
        tenantId: process.env.MICROSOFT_TENANT_ID
      });

      const tokens = await oneDriveService.exchangeCodeForTokens(code);

      // Store tokens in database (should be encrypted)
      await fastify.prisma.tenantIntegration.upsert({
        where: {
          tenantId_provider: {
            tenantId,
            provider: 'ONEDRIVE'
          }
        },
        update: {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          isActive: true,
          updatedAt: new Date()
        },
        create: {
          tenantId,
          provider: 'ONEDRIVE',
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          isActive: true,
          configuredBy: userId
        }
      });

      return { success: true, message: 'OneDrive connected successfully' };
    } catch (error) {
      fastify.log.error('Error processing OneDrive callback:', error);
      return reply.status(500).send({ error: 'Failed to connect OneDrive' });
    }
  });

  // Upload document to Google Drive
  fastify.post<{ Body: DriveUploadBody }>('/integrations/drive/google/upload', {
    preHandler: [requireAuth(), requireTenant()]
  }, async (request, reply) => {
    try {
      const { fileName, fileContent, mimeType } = request.body;
      const tenantId = request.tenant.id;

      // Get stored tokens
      const integration = await fastify.prisma.tenantIntegration.findUnique({
        where: {
          tenantId_provider: {
            tenantId,
            provider: 'GOOGLE_DRIVE'
          }
        }
      });

      if (!integration || !integration.isActive) {
        return reply.status(400).send({ error: 'Google Drive not connected' });
      }

      const googleDriveService = new GoogleDriveService({
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        redirectUri: process.env.GOOGLE_REDIRECT_URI!
      });

      googleDriveService.setCredentials(integration.accessToken, integration.refreshToken || undefined);

      // Get or create clinic folder
      const clinicName = request.tenant.name;
      const clinicFolderId = await googleDriveService.getOrCreateClinicFolder(clinicName);

      // Upload file
      const fileBuffer = Buffer.from(fileContent, 'base64');
      const fileId = await googleDriveService.uploadFile({
        fileName,
        fileContent: fileBuffer,
        mimeType,
        clinicFolderId
      });

      return { success: true, fileId, message: 'File uploaded to Google Drive successfully' };
    } catch (error) {
      fastify.log.error('Error uploading to Google Drive:', error);
      return reply.status(500).send({ error: 'Failed to upload to Google Drive' });
    }
  });

  // Upload document to OneDrive
  fastify.post<{ Body: DriveUploadBody }>('/integrations/drive/onedrive/upload', {
    preHandler: [requireAuth(), requireTenant()]
  }, async (request, reply) => {
    try {
      const { fileName, fileContent, mimeType } = request.body;
      const tenantId = request.tenant.id;

      // Get stored tokens
      const integration = await fastify.prisma.tenantIntegration.findUnique({
        where: {
          tenantId_provider: {
            tenantId,
            provider: 'ONEDRIVE'
          }
        }
      });

      if (!integration || !integration.isActive) {
        return reply.status(400).send({ error: 'OneDrive not connected' });
      }

      const oneDriveService = new OneDriveService({
        clientId: process.env.MICROSOFT_CLIENT_ID!,
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET!,
        redirectUri: process.env.MICROSOFT_REDIRECT_URI!,
        tenantId: process.env.MICROSOFT_TENANT_ID
      });

      oneDriveService.setCredentials(integration.accessToken, integration.refreshToken || undefined);

      // Get or create clinic folder
      const clinicName = request.tenant.name;
      const clinicFolderId = await oneDriveService.getOrCreateClinicFolder(clinicName);

      // Upload file
      const fileBuffer = Buffer.from(fileContent, 'base64');
      const fileId = await oneDriveService.uploadFile({
        fileName,
        fileContent: fileBuffer,
        mimeType,
        clinicFolderId
      });

      return { success: true, fileId, message: 'File uploaded to OneDrive successfully' };
    } catch (error) {
      fastify.log.error('Error uploading to OneDrive:', error);
      return reply.status(500).send({ error: 'Failed to upload to OneDrive' });
    }
  });

  // Get drive integration status
  fastify.get('/integrations/drive/status', {
    preHandler: [requireAuth(), requireTenant()]
  }, async (request, reply) => {
    try {
      const tenantId = request.tenant.id;

      const integrations = await fastify.prisma.tenantIntegration.findMany({
        where: {
          tenantId,
          provider: {
            in: ['GOOGLE_DRIVE', 'ONEDRIVE']
          }
        },
        select: {
          provider: true,
          isActive: true,
          createdAt: true,
          updatedAt: true
        }
      });

      const status = {
        googleDrive: integrations.find(i => i.provider === 'GOOGLE_DRIVE') || null,
        oneDrive: integrations.find(i => i.provider === 'ONEDRIVE') || null
      };

      return { status };
    } catch (error) {
      fastify.log.error('Error getting drive integration status:', error);
      return reply.status(500).send({ error: 'Failed to get integration status' });
    }
  });

  // Disconnect drive integration
  fastify.delete('/integrations/drive/:provider', {
    preHandler: [requireAuth(), requireTenant()]
  }, async (request, reply) => {
    try {
      const { provider } = request.params as { provider: string };
      const tenantId = request.tenant.id;

      if (!['google', 'onedrive'].includes(provider.toLowerCase())) {
        return reply.status(400).send({ error: 'Invalid provider' });
      }

      const driveProvider = provider.toLowerCase() === 'google' ? 'GOOGLE_DRIVE' : 'ONEDRIVE';

      await fastify.prisma.tenantIntegration.updateMany({
        where: {
          tenantId,
          provider: driveProvider
        },
        data: {
          isActive: false,
          accessToken: null,
          refreshToken: null,
          updatedAt: new Date()
        }
      });

      return { success: true, message: `${provider} disconnected successfully` };
    } catch (error) {
      fastify.log.error('Error disconnecting drive integration:', error);
      return reply.status(500).send({ error: 'Failed to disconnect integration' });
    }
  });
}