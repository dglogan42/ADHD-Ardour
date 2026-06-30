;nyquist plug-in
;version 4
;type process
;name "ADHD Vibes Voice Mask..."
;action "Putting on the mask..."
;author "tinkering-engineer"
;release "1.0.0"
;copyright "Released under the MIT License"

;; The thematic centrepiece of the ADHD Vibes toolkit. This effect does the
;; OPPOSITE of a helpful processor: it deliberately flattens a voice toward a
;; polished, "acceptable", affect-less broadcast tone -- heavy downward
;; compression to crush the dynamics, then a body cut + air roll-off so every
;; take sits the same uniform way. The "Mask amount" is a wet/dry blend, so you
;; can automate the mask slipping on and off: 0% = the natural, unflattened
;; voice (breath and all), 100% = fully masked.
;;
;; NOTE: idiomatic Nyquist, but not yet run in Audacity here -- load it, try it on
;; a vocal clip, and tune. Works on mono and stereo.

;control mask   "Mask amount (wet/dry)" real "%"   100   0   100
;control thresh "Squash threshold"      real "dB"  -30 -60     0
;control ratio  "Squash ratio"          real ":1"    8   1    20
;control makeup "Make-up gain"          real "dB"    6   0    24
;control hp     "Body cut (HPF)"        real "Hz"  120  20   400
;control tone   "Broadcast tone (LPF)"  real "Hz" 9000 2000 16000

(setf mix (/ mask 100.0))                 ; wet/dry as 0..1
(setf mk (db-to-linear makeup))           ; make-up as a linear gain
(setf ln10/20 (/ (log 10.0) 20.0))        ; ln(10)/20, for dB <-> linear on sounds

;; Hand-rolled feed-forward downward compressor (same primitives as the gate).
(defun squash (sig)
  (let* ((env   (snd-follow (s-abs sig) 1.0e-5 0.005 0.120 256))
         ;; envelope in dB:  20*log10(env) = (20/ln10) * ln(env)
         (envdb (mult (/ 1.0 ln10/20) (s-log (s-max env 1.0e-5))))
         ;; how far over threshold we are (dB), clamped at 0
         (over  (s-max 0.0 (sum envdb (* -1.0 thresh))))
         ;; gain reduction in dB for the chosen ratio
         (reddb (mult (- 1.0 (/ 1.0 ratio)) over))
         ;; back to a linear gain: 10^(-reddb/20)
         (gain  (s-exp (mult (* -1.0 ln10/20) reddb))))
    (mult (mult sig gain) mk)))

(defun mask-voice (sig)
  (let* ((squashed (squash sig))
         ;; broadcast "sameness": trim the body and the air
         (wet (lowpass8 (highpass8 squashed hp) tone)))
    (sum (mult (- 1.0 mix) sig)     ; dry: the real voice
         (mult mix wet))))          ; wet: the mask

(multichan-expand #'mask-voice *track*)
