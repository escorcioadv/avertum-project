import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export interface GoogleDriveConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface UploadFileParams {
  fileName: string;
  fileContent: Buffer;
  mimeType: string;
  clinicFolderId?: string;
}

export class GoogleDriveService {
  private oauth2Client: OAuth2Client;

  constructor(private config: GoogleDriveConfig) {
    this.oauth2Client = new google.auth.OAuth2(
      config.clientId,
      config.clientSecret,
      config.redirectUri
    );
  }

  generateAuthUrl(scope: string[] = ['https://www.googleapis.com/auth/drive.file']): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope,
      prompt: 'consent'
    });
  }

  async exchangeCodeForTokens(code: string): Promise<{ access_token: string; refresh_token?: string }> {
    const { tokens } = await this.oauth2Client.getToken(code);
    this.oauth2Client.setCredentials(tokens);

    return {
      access_token: tokens.access_token!,
      refresh_token: tokens.refresh_token
    };
  }

  setCredentials(accessToken: string, refreshToken?: string): void {
    this.oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken
    });
  }

  async createClinicFolder(clinicName: string, parentFolderId?: string): Promise<string> {
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

    const folderMetadata = {
      name: `Clínica ${clinicName}`,
      mimeType: 'application/vnd.google-apps.folder',
      parents: parentFolderId ? [parentFolderId] : undefined
    };

    const response = await drive.files.create({
      requestBody: folderMetadata,
      fields: 'id'
    });

    return response.data.id!;
  }

  async uploadFile(params: UploadFileParams): Promise<string> {
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

    const fileMetadata = {
      name: params.fileName,
      parents: params.clinicFolderId ? [params.clinicFolderId] : undefined
    };

    const media = {
      mimeType: params.mimeType,
      body: params.fileContent
    };

    const response = await drive.files.create({
      requestBody: fileMetadata,
      media: media,
      fields: 'id,name,webViewLink'
    });

    return response.data.id!;
  }

  async findFolder(folderName: string, parentFolderId?: string): Promise<string | null> {
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

    let query = `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    if (parentFolderId) {
      query += ` and '${parentFolderId}' in parents`;
    }

    const response = await drive.files.list({
      q: query,
      fields: 'files(id, name)',
      pageSize: 1
    });

    return response.data.files?.[0]?.id || null;
  }

  async getOrCreateClinicFolder(clinicName: string): Promise<string> {
    const folderName = `Clínica ${clinicName}`;
    let folderId = await this.findFolder(folderName);

    if (!folderId) {
      folderId = await this.createClinicFolder(clinicName);
    }

    return folderId;
  }

  async getFileInfo(fileId: string): Promise<{ name: string; webViewLink: string } | null> {
    try {
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

      const response = await drive.files.get({
        fileId,
        fields: 'id,name,webViewLink'
      });

      return {
        name: response.data.name!,
        webViewLink: response.data.webViewLink!
      };
    } catch (error) {
      console.error('Error getting file info:', error);
      return null;
    }
  }

  async deleteFile(fileId: string): Promise<boolean> {
    try {
      const drive = google.drive({ version: 'v3', auth: this.oauth2Client });
      await drive.files.delete({ fileId });
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }

  async refreshAccessToken(): Promise<{ access_token: string } | null> {
    try {
      const { credentials } = await this.oauth2Client.refreshAccessToken();
      return {
        access_token: credentials.access_token!
      };
    } catch (error) {
      console.error('Error refreshing access token:', error);
      return null;
    }
  }
}