;nyquist plug-in
;version 4
;type generate
;name "ADHD Vibes Overwhelm..."
;action "Building the noise floor of a too-loud world..."
;author "tinkering-engineer"
;release "1.0.0"
;copyright "Released under the MIT License"

;; A sensory-overload bed: layered competing stimuli you can lay under narration to
;; *let the listener feel* what masking is costing. One Intensity knob ramps the whole
;; thing from a faint room drone up to an overwhelming wall. Companion piece to the
;; Voice Mask effect -- automate both off the same envelope and the masking effort and
;; the sensory load rise together.
;;
;; Layers: HVAC/room drone, fluorescent electrical hum, overlapping voices (babble),
;; a tinnitus-ish ring, and notification pings that get more frequent as it builds.
;;
;; NOTE: idiomatic Nyquist, but not yet run in Audacity here -- generate a few seconds
;; and tune. Mono output (drops onto any track).

;control intensity "Intensity"    real "%"       50  0  100
;control dur       "Duration"     real "seconds" 10  1  120
;control level     "Output level" real "dB"     -12 -48    0

(setf k (/ intensity 100.0))          ; intensity as 0..1
(setf out-gain (db-to-linear level))

;; a sustained tone at an absolute frequency, dur seconds long
(defun tone (hz) (stretch dur (hzosc hz)))

;; HVAC / room drone -- heavily low-passed noise, quietly always there
(defun air () (mult 0.35 (lowpass8 (noise dur) 180)))

;; fluorescent / electrical hum -- mains tone plus harmonics
(defun hum ()
  (mult (* 0.18 k)
        (sum (tone 50) (mult 0.5 (tone 100)) (mult 0.3 (tone 150)))))

;; overlapping voices -- speech-band noise wobbled at a syllabic rate
(defun babble ()
  (let* ((band (lowpass8 (highpass8 (noise dur) 300) 3000))
         (syllables (s-max 0.0 (lowpass8 (noise dur) 7))))
    (mult (* 0.9 k) (mult band syllables))))

;; tinnitus-ish ring -- only really bites near full intensity
(defun ring () (mult (* 0.08 k k) (tone 5200)))

;; one notification blip: fast attack, short decay
(defun blip () (mult (pwl 0.004 1 0.10 0) (hzosc 1180)))

;; pings, more frequent as intensity rises
(defun pings ()
  (let* ((gap (/ 1.0 (+ 0.4 (* 4.0 k))))
         (seg (+ 0.12 gap))
         (n   (+ 2 (truncate (/ dur seg)))))
    (mult (* 0.5 k)
          (seqrep (i n) (seq (blip) (s-rest gap))))))

(setf bed (sum (air) (hum) (babble) (ring) (pings)))
(extract-abs 0 dur (clip (mult out-gain bed) 0.98))
