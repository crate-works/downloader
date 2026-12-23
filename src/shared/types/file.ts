type MediaType = 'audio/wav' | 'audio/mpeg' | 'video/x-matroska' | 'video/x-msvideo' | 'video/mxf' | 'application/mxf' | string;

type FileType = 'audio' | 'video' | 'other';

type FileAccess = {
  content: boolean;
  contentAuthorizationUrl?: string | undefined;
};

export type EntityRef = {
  id: string;
  name: string;
};

export type RoCrateFile = {
  id: string;
  name: string;
  filename: string;
  mediaType: MediaType;
  size: number;
  memberOf: EntityRef;
  access?: FileAccess;
};

export const getFileType = (mediaType: string): FileType => {
  if (mediaType.startsWith('audio/')) {
    return 'audio';
  }

  if (mediaType.startsWith('video/') || mediaType === 'application/mxf') {
    return 'video';
  }

  return 'other';
};
