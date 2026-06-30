;nyquist plug-in
;version 4
;type process
;name "ADHD Vibes Noise Gate..."
;action "Gating the noise floor..."
;author "tinkering-engineer"
;release "1.0.0"
;copyright "Released under the MIT License"

;; A speech-tuned noise gate for podcast voice tracks: anything quieter than the
;; threshold (room tone, fan, keyboard between sentences) is pushed down toward the
;; reduction floor, with a soft knee and asymmetric attack/release so word onsets
;; aren't clipped and tails don't slam shut. The Audacity-native counterpart of the
;; a-Gate panel in the ADHD Vibes web control surface.
;;
;; NOTE: written to idiomatic Nyquist but not yet run in Audacity here — load it,
;; run on a clip, and nudge the controls. It processes mono and stereo.

;control thresh   "Threshold"        real "dB" -40  -80    0
;control floor-db "Reduction floor"  real "dB" -40 -100    0
;control atk      "Attack"           real "ms"   5    0  200
;control rel      "Release"          real "ms" 120    0 2000
;control knee     "Soft knee"        real "dB"   6    0   24

(setf thr (db-to-linear thresh))            ; threshold as a linear amplitude
(setf fl  (db-to-linear floor-db))          ; gain applied while gate is closed
(setf knee-ratio (db-to-linear (- knee)))   ; bottom of the knee, relative to thr

(defun gate-one (sig)
  (let* (;; fast rectified envelope to decide open/closed
         (det (snd-follow (s-abs sig) 0.0 0.001 0.010 256))
         ;; soft-knee opening: 0 below the knee, ramps to 1 at the threshold
         (lo   (* thr knee-ratio))
         (span (max 1.0e-9 (- thr lo)))
         (open (s-min 1.0 (s-max 0.0 (mult (/ 1.0 span) (sum det (* -1.0 lo))))))
         ;; target gain: floor when closed, unity when open
         (target (sum fl (mult (- 1.0 fl) open)))
         ;; smooth the gain itself for click-free attack/release
         (gain (snd-follow target fl (/ atk 1000.0) (/ rel 1000.0) 256)))
    (mult sig gain)))

(multichan-expand #'gate-one *track*)
