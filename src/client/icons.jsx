/** Original, tiny stroke icons. They tint with currentColor inside theme buttons. */

function Svg({ size = 16, viewBox = '0 0 24 24', children, className, ...rest }) {
  return (
    <svg width={size} height={size} viewBox={viewBox} fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} {...rest}>
      {children}
    </svg>
  )
}

export function MissionIcon(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.2" />
      <circle cx="12" cy="12" r="4.5" opacity=".6" />
      <path d="M12 12 18.2 5.8" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <path d="m5.8 17.2 2.3 1.4" opacity=".55" />
    </Svg>
  )
}

export function AnswerIcon(props) {
  return (
    <Svg {...props}>
      <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v7.5A1.5 1.5 0 0 1 19 16h-7.4L7 20v-4H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" />
      <path d="M8 10h8M8 13h5" />
    </Svg>
  )
}

export function PlanIcon(props) {
  return (
    <Svg {...props}>
      <path d="M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14.5a1 1 0 0 1-1 1L12 18l-5.5 2.5a1 1 0 0 1-1-1V5A1.5 1.5 0 0 1 7 3.5Z" />
      <path d="M8.8 8.2h6.4M8.8 11.4h4.6" />
      <path d="m15.8 14.2 1.4 1.4 2.4-2.5" opacity=".7" />
    </Svg>
  )
}

export function EyeIcon(props) {
  return (
    <Svg {...props}>
      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </Svg>
  )
}

export function EditIcon(props) {
  return (
    <Svg {...props}>
      <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="m14.5 6.5 3 3" />
    </Svg>
  )
}

export function ShieldIcon(props) {
  return (
    <Svg {...props}>
      <path d="M12 3 4.8 5.8v5.7c0 4.4 3 7.5 7.2 9.3 4.2-1.8 7.2-4.9 7.2-9.3V5.8L12 3Z" />
      <path d="m9 12 2.1 2.1L15.2 10" />
    </Svg>
  )
}

export function SparkIcon(props) {
  return (
    <Svg {...props}>
      <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
      <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
    </Svg>
  )
}

export function ChevronIcon(props) {
  return (
    <Svg {...props}>
      <path d="m7 9.5 5 5 5-5" />
    </Svg>
  )
}

export function CheckIcon(props) {
  return (
    <Svg {...props}>
      <path d="m5 12.5 4.2 4.2L19 6.8" />
    </Svg>
  )
}

export function CloseIcon(props) {
  return (
    <Svg {...props}>
      <path d="m6 6 12 12M18 6 6 18" />
    </Svg>
  )
}

export function BellIcon(props) {
  return (
    <Svg {...props}>
      <path d="M6 16V10a6 6 0 0 1 12 0v6l1.5 2h-15L6 16Z" />
      <path d="M10 20.5h4" />
    </Svg>
  )
}

export function ClockIcon(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </Svg>
  )
}

export function PlusIcon(props) {
  return (
    <Svg {...props}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  )
}

export function TrashIcon(props) {
  return (
    <Svg {...props}>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M7 7l.8 12h8.4L17 7" />
      <path d="M10 10.5v5M14 10.5v5" />
    </Svg>
  )
}

export function FlagIcon(props) {
  return (
    <Svg {...props}>
      <path d="M5 21V3.5M5 4.5h11l-1.7 3.3L16 11H5" />
    </Svg>
  )
}

export function PointerIcon(props) {
  return (
    <Svg {...props}>
      <path d="m5 3 12.5 8.5-5.3 1.2 2.6 5.7-2.5 1.1-2.6-5.6L6 17.5 5 3Z" />
    </Svg>
  )
}
