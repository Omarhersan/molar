export interface AppointmentLike {
  id: string;
  hora_inicio: string;
  hora_fin: string;
}

export interface AppointmentLayout {
  width: string;
  left: string;
  zIndex: number;
}

function timeToMinutes(time: string): number {
  if (!time) return 0;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Calculates layout (width, left, zIndex) for overlapping appointments.
 * Uses clustering + column packing algorithm ported from Recepción.
 */
export function calculateAppointmentLayout(
  appointments: AppointmentLike[]
): Map<string, AppointmentLayout> {
  const layoutMap = new Map<string, AppointmentLayout>();
  if (!appointments || appointments.length === 0) return layoutMap;

  // Sort by start time, then longest first for better packing
  const sorted = [...appointments].sort((a, b) => {
    const startA = timeToMinutes(a.hora_inicio);
    const startB = timeToMinutes(b.hora_inicio);
    if (startA !== startB) return startA - startB;
    const endA = timeToMinutes(a.hora_fin);
    const endB = timeToMinutes(b.hora_fin);
    return (endB - startB) - (endA - startA);
  });

  // Group into connected clusters (overlapping sets)
  const clusters: AppointmentLike[][] = [];
  let currentCluster: AppointmentLike[] = [];
  let clusterEnd = -1;

  for (const app of sorted) {
    const start = timeToMinutes(app.hora_inicio);
    const end = timeToMinutes(app.hora_fin);

    if (currentCluster.length === 0) {
      currentCluster.push(app);
      clusterEnd = end;
    } else if (start < clusterEnd) {
      currentCluster.push(app);
      clusterEnd = Math.max(clusterEnd, end);
    } else {
      clusters.push(currentCluster);
      currentCluster = [app];
      clusterEnd = end;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  // Process each cluster: assign columns
  for (const cluster of clusters) {
    assignColumns(cluster, layoutMap);
  }

  return layoutMap;
}

function assignColumns(
  cluster: AppointmentLike[],
  layoutMap: Map<string, AppointmentLayout>
) {
  const columns: AppointmentLike[][] = [];
  const colIndexMap = new Map<string, number>();

  for (const app of cluster) {
    const start = timeToMinutes(app.hora_inicio);

    // Place in first column where it fits (no overlap)
    let placed = false;
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      const lastInCol = col[col.length - 1];
      const lastEnd = timeToMinutes(lastInCol.hora_fin);

      if (start >= lastEnd) {
        col.push(app);
        colIndexMap.set(app.id, i);
        placed = true;
        break;
      }
    }

    if (!placed) {
      columns.push([app]);
      colIndexMap.set(app.id, columns.length - 1);
    }
  }

  const numColumns = columns.length;
  const widthPercent = 100 / numColumns;

  for (const app of cluster) {
    const colIndex = colIndexMap.get(app.id) ?? 0;
    layoutMap.set(app.id, {
      width: `calc(${widthPercent}% - 4px)`,
      left: `${colIndex * widthPercent}%`,
      zIndex: 10 + colIndex,
    });
  }
}
