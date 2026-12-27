import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera'
import * as ImagePicker from 'expo-image-picker'
import { router, useIsFocused, useLocalSearchParams } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useEffect, useRef, useState } from 'react'
import { Animated, AppState, Easing, Linking, Platform, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'

import { Btn, Ib, Mark, T, useAV } from '@/components/kit'
import { goBack } from '@/components/Screen'
import { draft, MAX_CLIP_SECONDS, type CameraTarget } from '@/features/camera/draft'
import { shrink } from '@/features/photos/photo'
import { toastError } from '@/state/toast'
import { color } from '@/theme'

const Arc = Animated.createAnimatedComponent(Circle)
const LEN = 2 * Math.PI * 40
const web = Platform.OS === 'web'
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/**
 * Tap for a photo, hold for a video of up to 15 seconds. `to`: "story", "chat" (with chatId: a Homies chat), or
 * empty to choose afterwards.
 */
export default function Camera() {
  const { to = '', chatId } = useLocalSearchParams<{ to?: CameraTarget; chatId?: string }>()
  const inset = useSafeAreaInsets()
  const focused = useIsFocused()
  const [cam, askCam] = useCameraPermissions()
  const [mic, askMic] = useMicrophonePermissions()
  const [mode, setMode] = useState<'picture' | 'video'>('picture')
  const [face, setFace] = useState<'front' | 'back'>('back')
  const [sec, setSec] = useState(-1)
  const [shown, setShown] = useState(true)
  const [failed, setFailed] = useState(false)
  const ref = useRef<CameraView>(null)
  const ready = useRef(() => {})
  const live = useRef(false)
  const holding = useRef(false)
  const recording = useRef(false)
  const busy = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const arc = useAV()

  useEffect(() => { if (cam && !cam.granted && cam.canAskAgain) void askCam() }, [cam, askCam])
  useEffect(() => { if (!web && cam?.granted && mic && !mic.granted && mic.canAskAgain) void askMic() }, [cam?.granted, mic, askMic])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { setShown(s !== 'background'); if (s !== 'active') release(true) })
    return () => { sub.remove(); clearTimeout(timer.current); holding.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (sec < 0) return
    const i = setInterval(() => setSec((n) => Math.min(MAX_CLIP_SECONDS, n + 1)), 1000)
    return () => clearInterval(i)
  }, [sec < 0]) // eslint-disable-line react-hooks/exhaustive-deps

  const open = (uri: string, video: boolean, width: number, height: number) => {
    draft.current = { uri, video, width, height }
    router.replace({ pathname: '/send', params: { to, ...(chatId ? { chatId } : {}) } })
  }

  const photo = async () => {
    if (busy.current || !live.current) return
    busy.current = true
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    try {
      const p = await ref.current!.takePictureAsync({ quality: 1, exif: false })
      const small = await shrink({ uri: p.uri, width: p.width, height: p.height })
      open(small.uri, false, small.width, small.height)
    } catch {
      toastError("That didn't work. Try again.")
      busy.current = false
    }
  }

  const video = async () => {
    if (busy.current || !live.current) return
    if (web) return toastError('Videos work in the phone app.')
    busy.current = holding.current = true
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    const on = new Promise<void>((r) => { ready.current = r })
    setMode('video')
    await Promise.race([on, wait(900)]) // the camera starts again for video
    let uri = ''
    for (let i = 0; i < 2 && holding.current && !uri; i++) {
      try {
        recording.current = true
        setSec(0)
        arc.setValue(0)
        Animated.timing(arc, { toValue: 1, duration: MAX_CLIP_SECONDS * 1000, easing: Easing.linear, useNativeDriver: false }).start()
        uri = (await ref.current!.recordAsync({ maxDuration: MAX_CLIP_SECONDS }))?.uri ?? ''
      } catch { await wait(400) }
    }
    recording.current = holding.current = false
    arc.stopAnimation()
    arc.setValue(0)
    setSec(-1)
    if (uri) return open(uri, true, 720, 1280)
    setMode('picture')
    busy.current = false
    toastError('Too short. Hold a little longer.')
  }

  const release = (cancel = false) => {
    clearTimeout(timer.current)
    timer.current = undefined
    holding.current = false
    if (recording.current) ref.current?.stopRecording()
    else if (!cancel && !busy.current) void photo()
  }
  const press = () => { if (!web) timer.current = setTimeout(() => void video(), 300) }

  const gallery = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: web ? ['images'] : ['images', 'videos'], quality: 1, exif: false, videoMaxDuration: MAX_CLIP_SECONDS })
    const a = picked.canceled ? undefined : picked.assets[0]
    if (!a) return
    if (a.type === 'video') {
      if ((a.duration ?? 0) > MAX_CLIP_SECONDS * 1000 + 500) return toastError(`Choose a video of ${MAX_CLIP_SECONDS} seconds or less.`)
      return open(a.uri, true, a.width || 720, a.height || 1280)
    }
    const small = await shrink({ uri: a.uri, width: a.width, height: a.height })
    open(small.uri, false, small.width, small.height)
  }

  const see = cam?.granted && focused && shown && !failed
  return (
    <View style={s.fill}>
      {see
        ? <CameraView ref={ref} style={StyleSheet.absoluteFill} facing={face} mode={mode} mute={!mic?.granted} mirror={face === 'front'} videoQuality="720p"
            onCameraReady={() => { live.current = true; ready.current() }} onMountError={() => setFailed(true)} />
        : (
          <View style={s.off}>
            <Mark s={64} a={color.lav} b="#fff" />
            <T w={7} c={color.onInk}>{failed ? "Camera didn't open" : cam && !cam.granted ? 'Camera is blocked' : 'Turn on your camera'}</T>
            <T s={14} c={color.onInkMute} center>{failed ? 'Close other apps that use the camera, then try again.' : cam && !cam.granted && !cam.canAskAgain ? 'Allow it in your phone settings.' : 'Allow it when your phone asks.'}</T>
            {(failed || (cam && !cam.granted)) && (
              <Btn h t={failed ? 'Try again' : cam?.canAskAgain ? 'Allow camera' : 'Open settings'} style={{ marginTop: 12 }}
                on={() => (failed ? setFailed(false) : cam?.canAskAgain ? void askCam() : void Linking.openSettings())} />
            )}
          </View>
        )}
      <View style={[s.top, { top: inset.top + 4 }]}>
        <Ib n="x" t="Close" c={color.onInk} on={goBack} />
        {sec >= 0 && <T w={7} c={color.onInk} accessibilityRole="timer">0:{String(sec).padStart(2, '0')}</T>}
        {sec < 0 ? <Ib n="flip" t="Switch camera" c={color.onInk} on={() => { live.current = false; setFace(face === 'front' ? 'back' : 'front') }} /> : <View style={{ width: 44 }} />}
      </View>
      <View style={[s.bottom, { bottom: Math.max(inset.bottom, 16) + 20 }]}>
        <T w={7} c={color.onInk} style={s.shadow}>{web ? 'Tap to take a photo' : 'Tap for photo, hold for video'}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={web ? 'Take a photo' : 'Take a photo. Hold to record a video'} onAccessibilityTap={() => void photo()}
          onPressIn={press} onPressOut={() => release()} pressRetentionOffset={400} style={s.shutter}>
          <Svg width={88} height={88} style={StyleSheet.absoluteFill}>
            <Circle cx={44} cy={44} r={40} fill="none" stroke="#ffffff59" strokeWidth={6} />
            <Arc cx={44} cy={44} r={40} fill="none" stroke={color.lav} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${LEN} ${LEN}`}
              strokeDashoffset={arc.interpolate({ inputRange: [0, 1], outputRange: [LEN, 0] })} transform="rotate(-90 44 44)" />
          </Svg>
          <View style={sec < 0 ? s.dot : [s.stop, { backgroundColor: color.lav }]} />
        </Pressable>
        {sec < 0 && <Ib n="img" t="Choose from gallery" c={color.onInk} style={s.gallery} on={() => void gallery()} />}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.ink },
  off: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 8 },
  top: { position: 'absolute', left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 16 },
  shadow: { textShadowColor: '#0008', textShadowRadius: 6 },
  shutter: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff' },
  stop: { width: 34, height: 34, borderRadius: 10 },
  gallery: { position: 'absolute', right: 34, bottom: 22 },
})
