import { Image } from 'expo-image'
import { useEventListener } from 'expo'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useEffect } from 'react'
import { StyleSheet } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

/** A video that plays by itself, with sound. */
function Clip({ uri, loop, paused, onEnd }: { uri: string; loop: boolean; paused?: boolean; onEnd?: () => void }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = loop; p.play() })
  useEventListener(player, 'playToEnd', () => onEnd?.())
  // Asked again once the video can play: a phone or browser may ignore the first ask while it loads.
  useEventListener(player, 'statusChange', ({ status }) => { if (status === 'readyToPlay' && !paused) player.play() })
  useEffect(() => {
    if (paused) player.pause()
    else player.play()
  }, [paused, player])
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />
}

/** A photo or a video filling the screen, with shade at the top and bottom so words on it can be read. */
export function Full({ uri, video, loop = true, paused, onEnd, label }: { uri: string; video?: boolean; loop?: boolean; paused?: boolean; onEnd?: () => void; label?: string }) {
  return (
    <>
      {video ? <Clip key={uri} uri={uri} loop={loop} paused={paused} onEnd={onEnd} /> : <Image source={uri} style={StyleSheet.absoluteFill} contentFit="contain" accessibilityLabel={label} />}
      <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1B1826" stopOpacity={0.7} />
            <Stop offset=".2" stopColor="#1B1826" stopOpacity={0} />
            <Stop offset=".74" stopColor="#1B1826" stopOpacity={0} />
            <Stop offset="1" stopColor="#1B1826" stopOpacity={0.75} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>
    </>
  )
}
