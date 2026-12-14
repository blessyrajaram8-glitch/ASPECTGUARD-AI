import type { ClassificationMetrics } from '../types';

export function ModelEvaluationCard({
  title,
  metrics,
}: {
  title: string;
  metrics: ClassificationMetrics;
}) {
  const { split_info, labels, confusion_matrix } = metrics;

  return (
    <div className="border border-slate-200 rounded-xl bg-white p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{metrics.model_name}</p>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Train {split_info.train_samples} · Val {split_info.validation_samples} · Test {split_info.test_samples} (Zero Leakage)
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500">Test Accuracy</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {(metrics.accuracy * 100).toFixed(1)}%
          </p>
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500">Macro Precision</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {(metrics.precision_macro * 100).toFixed(1)}%
          </p>
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500">Macro Recall</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {(metrics.recall_macro * 100).toFixed(1)}%
          </p>
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500">Macro F1-Score</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-700">
            {(metrics.f1_macro * 100).toFixed(1)}%
          </p>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-700 mb-2">
          Held-Out Test Set Confusion Matrix (Rows = Actual, Columns = Predicted)
        </p>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 font-medium">Actual \ Predicted</th>
                {labels.map((lbl) => (
                  <th key={lbl} className="py-2.5 px-3 font-semibold text-right">
                    {lbl}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {labels.map((rowLbl, rIdx) => (
                <tr key={rowLbl}>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">{rowLbl}</td>
                  {confusion_matrix[rIdx].map((val, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                        rIdx === cIdx
                          ? 'font-bold text-blue-800 bg-blue-50/60'
                          : 'text-slate-600'
                      }`}
                    >
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
