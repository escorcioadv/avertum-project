import { ConfidentialClientApplication, AuthenticationResult } from '@azure/msal-node';
import { Client } from '@microsoft/microsoft-graph-client';
import { AuthenticationProvider } from '@microsoft/microsoft-graph-client';

export interface OneDriveConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  tenantId?: string;
}

export interface UploadFileParams {
  fileName: string;
  fileContent: Buffer;
  mimeType: string;
  clinicFolderId?: string;
}

class TokenAuthenticationProvider implements AuthenticationProvider {
  constructor(private accessToken: string) {}

  async getAccessToken(): Promise<string> {
    return this.accessToken;
  }
}

export class OneDriveService {
  private msalClient: ConfidentialClientApplication;
  private graphClient?: Client;
  private accessToken?: string;

  constructor(private config: OneDriveConfig) {
    this.msalClient = new ConfidentialClientApplication({
      auth: {
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        authority: `https://login.microsoftonline.com/${config.tenantId || 'common'}`
      }
    });
  }

  generateAuthUrl(scopes: string[] = ['Files.ReadWrite', 'offline_access']): string {
    return this.msalClient.getAuthCodeUrl({
      scopes,
      redirectUri: this.config.redirectUri
    }).then(url => url).catch(err => {
      throw new Error(`Failed to generate auth URL: ${err.message}`);
    });
  }

  async exchangeCodeForTokens(code: string): Promise<{ access_token: string; refresh_token?: string }> {
    try {
      const response = await this.msalClient.acquireTokenByCode({
        code,
        scopes: ['Files.ReadWrite', 'offline_access'],
        redirectUri: this.config.redirectUri
      });

      this.setCredentials(response.accessToken, response.refreshToken);

      return {
        access_token: response.accessToken,
        refresh_token: response.refreshToken
      };
    } catch (error) {
      throw new Error(`Failed to exchange code for tokens: ${error}`);
    }
  }

  setCredentials(accessToken: string, refreshToken?: string): void {
    this.accessToken = accessToken;
    this.graphClient = Client.initWithMiddleware({
      authProvider: new TokenAuthenticationProvider(accessToken)
    });
  }

  async createClinicFolder(clinicName: string, parentFolderId?: string): Promise<string> {
    if (!this.graphClient) {
      throw new Error('GraphClient not initialized. Please set credentials first.');
    }

    const folderName = `Clínica ${clinicName}`;
    const parentPath = parentFolderId || '/me/drive/root';

    const folder = {
      name: folderName,
      folder: {},
      '@microsoft.graph.conflictBehavior': 'rename'
    };

    try {
      const response = await this.graphClient
        .api(`${parentPath}/children`)
        .post(folder);

      return response.id;
    } catch (error) {
      throw new Error(`Failed to create clinic folder: ${error}`);
    }
  }

  async uploadFile(params: UploadFileParams): Promise<string> {
    if (!this.graphClient) {
      throw new Error('GraphClient not initialized. Please set credentials first.');
    }

    const uploadPath = params.clinicFolderId
      ? `/me/drive/items/${params.clinicFolderId}:/${params.fileName}:/content`
      : `/me/drive/root:/${params.fileName}:/content`;

    try {
      const response = await this.graphClient
        .api(uploadPath)
        .put(params.fileContent);

      return response.id;
    } catch (error) {
      throw new Error(`Failed to upload file: ${error}`);
    }
  }

  async findFolder(folderName: string, parentFolderId?: string): Promise<string | null> {
    if (!this.graphClient) {
      throw new Error('GraphClient not initialized. Please set credentials first.');
    }

    try {
      const parentPath = parentFolderId
        ? `/me/drive/items/${parentFolderId}/children`
        : '/me/drive/root/children';

      const response = await this.graphClient
        .api(parentPath)
        .filter(`name eq '${folderName}' and folder ne null`)
        .get();

      return response.value?.[0]?.id || null;
    } catch (error) {
      console.error('Error finding folder:', error);
      return null;
    }
  }

  async getOrCreateClinicFolder(clinicName: string): Promise<string> {
    const folderName = `Clínica ${clinicName}`;
    let folderId = await this.findFolder(folderName);

    if (!folderId) {
      folderId = await this.createClinicFolder(clinicName);
    }

    return folderId;
  }

  async getFileInfo(fileId: string): Promise<{ name: string; webUrl: string } | null> {
    if (!this.graphClient) {
      throw new Error('GraphClient not initialized. Please set credentials first.');
    }

    try {
      const response = await this.graphClient
        .api(`/me/drive/items/${fileId}`)
        .select('name,webUrl')
        .get();

      return {
        name: response.name,
        webUrl: response.webUrl
      };
    } catch (error) {
      console.error('Error getting file info:', error);
      return null;
    }
  }

  async deleteFile(fileId: string): Promise<boolean> {
    if (!this.graphClient) {
      throw new Error('GraphClient not initialized. Please set credentials first.');
    }

    try {
      await this.graphClient
        .api(`/me/drive/items/${fileId}`)
        .delete();
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }

  async refreshAccessToken(refreshToken: string): Promise<{ access_token: string } | null> {
    try {
      const response = await this.msalClient.acquireTokenSilent({
        scopes: ['Files.ReadWrite'],
        account: { homeAccountId: '', environment: '', tenantId: '', username: '', localAccountId: '' },
        forceRefresh: true
      });

      return {
        access_token: response.accessToken
      };
    } catch (error) {
      console.error('Error refreshing access token:', error);
      return null;
    }
  }

  async uploadLargeFile(params: UploadFileParams): Promise<string> {
    if (!this.graphClient) {
      throw new Error('GraphClient not initialized. Please set credentials first.');
    }

    const uploadPath = params.clinicFolderId
      ? `/me/drive/items/${params.clinicFolderId}:/${params.fileName}:`
      : `/me/drive/root:/${params.fileName}:`;

    try {
      // For files larger than 4MB, use upload session
      if (params.fileContent.length > 4 * 1024 * 1024) {
        const uploadSession = await this.graphClient
          .api(`${uploadPath}/createUploadSession`)
          .post({
            item: {
              '@microsoft.graph.conflictBehavior': 'rename',
              name: params.fileName
            }
          });

        // Upload in chunks (this is a simplified version)
        const response = await this.graphClient
          .api(uploadSession.uploadUrl)
          .put(params.fileContent);

        return response.id;
      } else {
        // Use simple upload for smaller files
        return await this.uploadFile(params);
      }
    } catch (error) {
      throw new Error(`Failed to upload large file: ${error}`);
    }
  }
}