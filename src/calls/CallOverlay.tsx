/**
 * Full-screen call UI (incoming / outgoing / in call / ended), mounted once above every screen.
 * Styled per interface: Veilchat = brand-blue night gradient, Veilgram = Telegram call colours.
 * Can shrink to a top banner ("Tap to return to call") while you keep using the app.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { BackHandler, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInUp, SlideOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  acceptCall,
  clearCallError,
  declineCall,
  dismissEnded,
  flipCamera,
  getLocalStream,
  getRemoteStream,
  hangUp,
  setMinimized,
  toggleCamera,
  toggleMute,
  toggleSpeaker,
  useCall,
  type ActiveCall,
  type CallPeer,
} from '@/calls/manager';
import { nativeCalls } from '@/calls/native';
import { AudioSink, VideoView } from '@/calls/VideoView';
import { Avatar } from '@/components/ui/Avatar';
import { Pressable } from '@/components/ui/Pressable';
import { useChats } from '@/store/chats';
import { useSettings } from '@/store/settings';
import { WgIcon, type WgIconName } from '@/wegram/Icon';
import { F } from '@/wegram/theme';
import { WgAvatar } from '@/wegram/ui';

type Look = { bg: [string, string, string]; accent: string; text: string; sub: string; btn: string; btnOn: string; btnOnIcon: string; red: string; green: string };
const LOOKS: Record<'wechat' | 'wegram', Look> = {
  // Veilchat: brand blue #1565C0 / #0F4888 into night
  wechat: { bg: ['#0F4888', '#0B2E57', '#081A30'], accent: '#1565C0', text: '#FFFFFF', sub: 'rgba(255,255,255,0.72)', btn: 'rgba(255,255,255,0.16)', btnOn: '#FFFFFF', btnOnIcon: '#0F4888', red: '#E53935', green: '#2E7D32' },
  // Veilgram: Telegram call screen (blue-violet dusk), accent #35AADB
  wegram: { bg: ['#3B6E9E', '#28506F', '#1C2C3B'], accent: '#35AADB', text: '#FFFFFF', sub: 'rgba(255,255,255,0.7)', btn: 'rgba(255,255,255,0.2)', btnOn: '#FFFFFF', btnOnIcon: '#28506F', red: '#FF3B30', green: '#34C759' },
};

const fmt = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(ss)}` : `${two(m)}:${two(ss)}`;
};

function useElapsed(since?: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [since]);
  return since ? Math.max(0, Math.floor((now - since) / 1000)) : 0;
}

const PEER_TEXT: Partial<Record<CallPeer['state'], string>> = {
  calling: 'Calling…',
  ringing: 'Ringing…',
  joined: 'Waiting…',
  connecting: 'Connecting…',
  reconnecting: 'Reconnecting…',
  left: 'Left',
  declined: 'Declined',
  busy: 'Busy',
  noanswer: 'No answer',
  failed: 'Couldn’t connect',
};

function statusLine(c: ActiveCall, elapsed: number): string {
  if (c.phase === 'ended') return c.endText ?? 'Call ended';
  if (c.phase === 'incoming') return c.group ? `${c.peers[c.callerId]?.name ?? ''} · group ${c.video ? 'video' : 'voice'} call` : c.video ? 'Incoming video call' : 'Incoming voice call';
  if (c.phase === 'active') {
    if (Object.values(c.peers).some((p) => p.state === 'reconnecting')) return 'Reconnecting…';
    return fmt(elapsed);
  }
  if (c.phase === 'connecting') return 'Connecting…';
  const states = Object.values(c.peers).map((p) => p.state);
  if (states.includes('ringing')) return 'Ringing…';
  return 'Calling…';
}

export function CallOverlay() {
  const call = useCall((s) => s.call);
  const error = useCall((s) => s.error);
  const mode = useSettings((s) => s.appMode);
  const look = LOOKS[mode] ?? LOOKS.wechat;

  // hardware back: minimise instead of leaving a live call stuck behind the app
  useEffect(() => {
    if (!call || call.minimized) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (call.phase === 'ended') dismissEnded();
      else if (call.phase !== 'incoming') setMinimized(true);
      return true;
    });
    return () => sub.remove();
  }, [call]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearCallError, 4000);
    return () => clearTimeout(t);
  }, [error]);

  return (
    <>
      {call && !call.minimized ? <CallScreen key={call.id} call={call} look={look} mode={mode} /> : null}
      {call?.minimized ? <CallBanner call={call} look={look} /> : null}
      {error ? (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)} style={styles.toastWrap} pointerEvents="none">
          <View style={[styles.toast, { backgroundColor: 'rgba(20,20,24,0.92)' }]}>
            <Text style={[styles.toastText, { fontFamily: F.medium }]}>{error}</Text>
          </View>
        </Animated.View>
      ) : null}
    </>
  );
}

function CallBanner({ call, look }: { call: ActiveCall; look: Look }) {
  const insets = useSafeAreaInsets();
  const elapsed = useElapsed(call.connectedAt);
  return (
    <Animated.View entering={SlideInUp.duration(220)} exiting={SlideOutUp.duration(180)} style={[styles.banner, { paddingTop: insets.top + 6, backgroundColor: look.green }]}>
      <Pressable accessibilityLabel="Return to call" feedback="row" onPress={() => setMinimized(false)} style={styles.bannerTap}>
        <WgIcon name={call.video ? 'video' : 'phoneFill'} size={16} color="#FFFFFF" />
        <Text style={[styles.bannerText, { fontFamily: F.medium }]} numberOfLines={1}>
          {call.title} · {statusLine(call, elapsed)}
        </Text>
        <Text style={[styles.bannerHint, { fontFamily: F.regular }]}>Tap to return</Text>
      </Pressable>
    </Animated.View>
  );
}

function PersonAvatar({ id, name, size, mode, group }: { id: string; name: string; size: number; mode: 'wechat' | 'wegram'; group?: boolean }) {
  const chat = useChats((s) => s.chats.find((c) => c.id === id));
  if (mode === 'wegram') return <WgAvatar id={id} name={name} size={size} avatar={chat?.avatar} group={group} />;
  return <Avatar avatar={chat?.avatar} name={name} size={size} />;
}

function RoundButton({ icon, label, onPress, on, color, big, look }: { icon: WgIconName; label: string; onPress: () => void; on?: boolean; color?: string; big?: boolean; look: Look }) {
  const size = big ? 72 : 60;
  return (
    <View style={styles.btnCol}>
      <Pressable accessibilityLabel={label} haptic onPress={onPress} style={[styles.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? (on ? look.btnOn : look.btn) }]}>
        <WgIcon name={icon} size={big ? 32 : 28} color={!color && on ? look.btnOnIcon : '#FFFFFF'} width={1.8} />
      </Pressable>
      <Text style={[styles.btnLabel, { color: look.sub, fontFamily: F.regular }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function CallScreen({ call, look, mode }: { call: ActiveCall; look: Look; mode: 'wechat' | 'wegram' }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const elapsed = useElapsed(call.connectedAt);
  const peers = call.order.map((id) => call.peers[id]).filter((p): p is CallPeer => !!p);
  const inCall = peers.filter((p) => p.state === 'connected' || p.state === 'reconnecting');
  const local = getLocalStream();
  const remoteVideos = call.video ? inCall.filter((p) => p.cam && getRemoteStream(p.id)) : [];
  const showVideo = call.video && call.phase !== 'ended' && (remoteVideos.length > 0 || (call.camOn && !!local));
  const isGroup = !!call.group;
  const ended = call.phase === 'ended';

  useEffect(() => {
    // video calls keep the screen on; voice calls let the proximity sensor handle it
    nativeCalls.setCallWindow(call.phase !== 'ended', call.video && call.phase !== 'ended');
  }, [call.phase, call.video]);

  const statusText = statusLine(call, elapsed);

  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, styles.root]}>
      <LinearGradient colors={look.bg} style={StyleSheet.absoluteFill} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} />

      {/* remote audio (web needs an element; native plays automatically) */}
      {inCall.map((p) => {
        const s = getRemoteStream(p.id);
        return s ? <AudioSink key={`a-${p.id}-${p.rev}`} stream={s} /> : null;
      })}

      {showVideo ? <VideoStage call={call} remote={remoteVideos} width={width} look={look} mode={mode} /> : null}

      {/* top bar */}
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        {call.phase !== 'incoming' && !ended ? (
          <Pressable accessibilityLabel="Minimise call" onPress={() => setMinimized(true)} style={styles.topBtn}>
            <WgIcon name="chevronDown" size={26} color="#FFFFFF" width={2} />
          </Pressable>
        ) : (
          <View style={styles.topBtn} />
        )}
        <View style={styles.e2e}>
          <WgIcon name="lock" size={13} color={look.sub} />
          <Text style={[styles.e2eText, { color: look.sub, fontFamily: F.regular }]}>End-to-end encrypted</Text>
        </View>
        <View style={styles.topBtn} />
      </View>

      {/* who */}
      {!showVideo || call.phase === 'incoming' ? (
        <View style={styles.center}>
          {isGroup && call.phase !== 'incoming' ? (
            <View style={styles.groupGrid}>
              {peers.map((p) => (
                <View key={p.id} style={styles.groupCell}>
                  <PersonAvatar id={p.id} name={p.name} size={76} mode={mode} />
                  <Text style={[styles.groupName, { color: look.text, fontFamily: F.medium }]} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={[styles.groupState, { color: look.sub, fontFamily: F.regular }]} numberOfLines={1}>
                    {p.state === 'connected' ? (p.mic ? 'In call' : 'Muted') : (PEER_TEXT[p.state] ?? '')}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Animated.View entering={FadeIn.duration(260).delay(60)} style={styles.who}>
              <PersonAvatar id={isGroup ? call.chatId : (peers[0]?.id ?? call.chatId)} name={call.title} size={132} mode={mode} group={isGroup} />
              <Text style={[styles.name, { color: look.text, fontFamily: F.semi }]} numberOfLines={1}>
                {call.title}
              </Text>
              <Text style={[styles.status, { color: look.sub, fontFamily: F.regular }]}>{statusText}</Text>
              {!isGroup && peers[0] && peers[0].state === 'connected' && !peers[0].mic ? (
                <View style={styles.mutedPill}>
                  <WgIcon name="micOff" size={14} color="#FFFFFF" />
                  <Text style={[styles.mutedText, { fontFamily: F.regular }]}>{peers[0].name} muted</Text>
                </View>
              ) : null}
            </Animated.View>
          )}
          {isGroup && call.phase !== 'incoming' ? <Text style={[styles.status, { color: look.sub, fontFamily: F.regular, marginTop: 18 }]}>{statusText}</Text> : null}
        </View>
      ) : (
        <View style={[styles.videoTitle, { top: insets.top + 52 }]} pointerEvents="none">
          <Text style={[styles.videoName, { fontFamily: F.semi }]} numberOfLines={1}>
            {call.title}
          </Text>
          <Text style={[styles.videoStatus, { fontFamily: F.regular }]}>{statusText}</Text>
        </View>
      )}

      {/* controls */}
      <View style={[styles.controls, { paddingBottom: insets.bottom + 28 }]}>
        {call.phase === 'incoming' ? (
          <View style={styles.row}>
            <RoundButton icon="hangup" label="Decline" big color={look.red} onPress={declineCall} look={look} />
            <RoundButton icon={call.video ? 'video' : 'phoneFill'} label="Accept" big color={look.green} onPress={() => void acceptCall()} look={look} />
          </View>
        ) : ended ? (
          <View style={styles.row}>
            <RoundButton icon="close" label="Close" onPress={dismissEnded} look={look} />
          </View>
        ) : (
          <>
            <View style={styles.row}>
              <RoundButton icon={call.speaker ? 'unmute' : 'muted'} label="Speaker" on={call.speaker} onPress={toggleSpeaker} look={look} />
              {call.video ? <RoundButton icon={call.camOn ? 'video' : 'videoOff'} label={call.camOn ? 'Camera' : 'Camera off'} on={call.camOn} onPress={toggleCamera} look={look} /> : null}
              {call.video && Platform.OS !== 'web' ? <RoundButton icon="flipCam" label="Flip" onPress={flipCamera} look={look} /> : null}
              <RoundButton icon={call.muted ? 'micOff' : 'mic'} label={call.muted ? 'Unmute' : 'Mute'} on={call.muted} onPress={toggleMute} look={look} />
            </View>
            <View style={[styles.row, { marginTop: 22 }]}>
              <RoundButton icon="hangup" label="End call" big color={look.red} onPress={hangUp} look={look} />
            </View>
          </>
        )}
      </View>
    </Animated.View>
  );
}

function VideoStage({ call, remote, width, look, mode }: { call: ActiveCall; remote: CallPeer[]; width: number; look: Look; mode: 'wechat' | 'wegram' }) {
  const insets = useSafeAreaInsets();
  const local = getLocalStream();
  const connected = Object.values(call.peers).filter((p) => p.state === 'connected' || p.state === 'reconnecting');
  // 1-to-1: remote full screen + local picture-in-picture. Group: grid of everyone incl. me.
  if (!call.group || connected.length <= 1) {
    const peer = remote[0];
    const stream = peer ? getRemoteStream(peer.id) : null;
    const pipW = Math.round(width * 0.28);
    return (
      <View style={StyleSheet.absoluteFill}>
        {stream ? (
          <VideoView key={`${peer?.id}-${peer?.rev}`} stream={stream} />
        ) : local && call.camOn ? (
          <VideoView key={`me-${call.localRev}`} stream={local} mirror={call.front} />
        ) : null}
        {stream && local && call.camOn ? (
          <View style={[styles.pip, { width: pipW, height: Math.round(pipW * 1.5), top: insets.top + 56 }]}>
            <VideoView key={`pip-${call.localRev}`} stream={local} mirror={call.front} zOrder={1} />
          </View>
        ) : null}
        <LinearGradient colors={['rgba(0,0,0,0.45)', 'transparent', 'transparent', 'rgba(0,0,0,0.55)']} locations={[0, 0.22, 0.7, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      </View>
    );
  }
  const tiles: { id: string; name: string; stream: ReturnType<typeof getRemoteStream>; mine?: boolean; cam: boolean }[] = [
    ...connected.map((p) => ({ id: p.id, name: p.name, stream: getRemoteStream(p.id), cam: p.cam })),
    { id: 'me', name: 'You', stream: local, mine: true, cam: call.camOn },
  ];
  const half = tiles.length > 2;
  return (
    <View style={[StyleSheet.absoluteFill, styles.grid, { paddingTop: insets.top + 48, paddingBottom: 200 }]}>
      {tiles.map((t) => (
        <View key={t.id} style={[styles.tile, { width: half ? '50%' : '100%', height: half ? '50%' : '50%' }]}>
          {t.stream && t.cam ? (
            <VideoView key={`${t.id}-${t.mine ? call.localRev : call.peers[t.id]?.rev}`} stream={t.stream} mirror={t.mine && call.front} />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.tileEmpty, { backgroundColor: look.btn }]}>
              <PersonAvatar id={t.id} name={t.name} size={64} mode={mode} />
            </View>
          )}
          <Text style={[styles.tileName, { fontFamily: F.medium }]} numberOfLines={1}>
            {t.name}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 1000, elevation: 1000 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  topBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  e2e: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  e2eText: { fontSize: 13 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  who: { alignItems: 'center', paddingHorizontal: 32 },
  name: { fontSize: 28, marginTop: 22, maxWidth: '100%' },
  status: { fontSize: 16, marginTop: 8 },
  mutedPill: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.25)' },
  mutedText: { color: '#FFFFFF', fontSize: 13 },
  groupGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', maxWidth: 340 },
  groupCell: { width: 150, alignItems: 'center', marginVertical: 12 },
  groupName: { fontSize: 16, marginTop: 10, maxWidth: 140 },
  groupState: { fontSize: 13, marginTop: 3 },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 22, paddingHorizontal: 16 },
  btnCol: { alignItems: 'center', width: 76 },
  round: { alignItems: 'center', justifyContent: 'center' },
  btnLabel: { fontSize: 12.5, marginTop: 8 },
  videoTitle: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  videoName: { color: '#FFFFFF', fontSize: 20 },
  videoStatus: { color: 'rgba(255,255,255,0.8)', fontSize: 14, marginTop: 4 },
  pip: { position: 'absolute', right: 14, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { padding: 3 },
  tileEmpty: { alignItems: 'center', justifyContent: 'center', borderRadius: 12, margin: 3 },
  tileName: { position: 'absolute', left: 12, bottom: 10, color: '#FFFFFF', fontSize: 13, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  banner: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 999, elevation: 999 },
  bannerTap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 9 },
  bannerText: { color: '#FFFFFF', fontSize: 14, flex: 1 },
  bannerHint: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 110, alignItems: 'center', zIndex: 1001, elevation: 1001 },
  toast: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, maxWidth: '86%' },
  toastText: { color: '#FFFFFF', fontSize: 14, textAlign: 'center' },
});
