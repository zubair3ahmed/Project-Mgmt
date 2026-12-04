import Card from './Card'

export default function StatCard({ label, value, sub, trend, className }) {
  return (
    <Card className={className ? `p-5 ${className}` : 'p-5'}>
      <p className="text-sm text-surface-500 font-medium mb-2">{label}</p>
      <p className="text-3xl font-bold text-surface-900 tracking-tight">{value}</p>
      {(sub || trend) && (
        <p className="text-sm text-surface-500 mt-2">
          {trend && (
            <span className={trend > 0 ? 'text-success font-medium' : 'text-danger font-medium'}>
              {trend > 0 ? '+' : ''}{trend}%
            </span>
          )}
          {trend && sub && ' · '}
          {sub}
        </p>
      )}
    </Card>
  )
}
