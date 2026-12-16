import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { db } from '../config/firebase';
import { useDrive } from './useDrive';
import { isDropbox, isOneDrive } from '../utils/helpers';
import {
  listStreamingVideos,
  addStreamingVideo,
  removeStreamingVideo,
  listStreamingLinksForUser,
} from '../services/streaming/streamingRepo';
import {
  createStreamingLinkCall,
  revokeStreamingLinkCall,
  uploadVideoToGoogleDrive,
} from '../services/streaming/streamingService';
import { formatStreamingError, normalizeStreamUrl } from '../services/streaming/formats';

export const useVideoStreaming = () => {
  const { user } = useSelector((s) => s.auth);
  const { connectedAccounts, getFreshAccount } = useDrive();

  const googleAccounts = useMemo(
    () => connectedAccounts.filter((a) => !isDropbox(a) && !isOneDrive(a)),
    [connectedAccounts]
  );

  const [videos, setVideos] = useState([]);
  const [links, setLinks] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const refresh = useCallback(async () => {
    if (!db || !user?.uid) {
      setVideos([]);
      setLinks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [videoPage, userLinks] = await Promise.all([
        listStreamingVideos(db, user.uid, { pageSize: 20 }),
        listStreamingLinksForUser(db, user.uid, { pageSize: 100 }),
      ]);
      setVideos(videoPage.items);
      setCursor(videoPage.nextCursor);
      setHasMore(videoPage.hasMore);
      setLinks(
        userLinks.map((l) => ({
          ...l,
          publicUrl: normalizeStreamUrl(l.publicUrl, import.meta.env.VITE_STREAM_BASE_URL),
        }))
      );
    } catch (err) {
      toast.error(formatStreamingError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const loadMore = useCallback(async () => {
    if (!db || !user?.uid || !hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listStreamingVideos(db, user.uid, { pageSize: 20, cursor });
      setVideos((prev) => {
        const seen = new Set(prev.map((v) => v.id));
        return [...prev, ...page.items.filter((v) => !seen.has(v.id))];
      });
      setCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      toast.error(formatStreamingError(err));
    } finally {
      setLoadingMore(false);
    }
  }, [user?.uid, hasMore, loadingMore, cursor]);

  const linksByVideoId = useMemo(() => {
    const map = {};
    for (const link of links) {
      if (!map[link.videoId]) map[link.videoId] = [];
      map[link.videoId].push(link);
    }
    return map;
  }, [links]);

  const stats = useMemo(() => {
    const activeLinks = links.filter((l) => l.status === 'active').length;
    const revokedLinks = links.filter((l) => l.status === 'revoked').length;
    const totalSize = videos.reduce((sum, v) => sum + (Number(v.fileSize) || 0), 0);
    return {
      totalVideos: videos.length,
      activeLinks,
      revokedLinks,
      totalSize,
    };
  }, [videos, links]);

  const addVideoFromDrive = useCallback(
    async (driveFile, accountEmail) => {
      if (!db || !user?.uid) throw new Error('Sign in to add videos.');
      const record = await addStreamingVideo(db, user.uid, driveFile, accountEmail);
      await refresh();
      toast.success(`Added "${record.fileName}" to Video Streaming`);
      return record;
    },
    [user?.uid, refresh]
  );

  const uploadVideo = useCallback(
    async (file, account, { onProgress, signal } = {}) => {
      if (!db || !user?.uid) throw new Error('Sign in to upload videos.');
      const fresh = await getFreshAccount(account);
      if (!fresh?.accessToken) {
        throw new Error(`Google Drive account (${account.email}) is disconnected. Please reconnect it.`);
      }
      const uploadedDriveFile = await uploadVideoToGoogleDrive(fresh.accessToken, file, {
        accountEmail: fresh.email,
        onProgress,
        signal,
      });
      const record = await addStreamingVideo(db, user.uid, uploadedDriveFile, fresh.email);
      await refresh();
      toast.success(`Uploaded "${record.fileName}" to Google Drive`);
      return record;
    },
    [user?.uid, getFreshAccount, refresh]
  );

  const generateLink = useCallback(
    async ({ video, confirmPublicSharing, expiresAt = null }) => {
      const res = await createStreamingLinkCall({
        videoId: video.id,
        driveFileId: video.driveFileId,
        accountEmail: video.accountEmail,
        confirmPublicSharing,
        expiresAt,
      });
      await refresh();
      toast.success('Streaming URL generated');
      return res;
    },
    [refresh]
  );

  const revokeLink = useCallback(
    async (linkId) => {
      const res = await revokeStreamingLinkCall({ linkId });
      await refresh();
      if (res.warning) {
        toast(res.warning, { icon: '⚠️' });
      } else {
        toast.success('Streaming URL revoked');
      }
      return res;
    },
    [refresh]
  );

  const removeVideo = useCallback(
    async (videoId) => {
      if (!db || !user?.uid) return;
      await removeStreamingVideo(db, user.uid, videoId);
      setVideos((prev) => prev.filter((v) => v.id !== videoId));
      toast.success('Removed from Video Streaming library (original Drive file untouched)');
    },
    [user?.uid]
  );

  return {
    googleAccounts,
    videos,
    links,
    linksByVideoId,
    stats,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    refresh,
    addVideoFromDrive,
    uploadVideo,
    generateLink,
    revokeLink,
    removeVideo,
  };
};
