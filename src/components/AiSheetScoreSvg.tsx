import { Note } from '@tonaljs/tonal';
import type { ReactNode } from 'react';
import type { DetectedBarChord } from '../audio/ai-chord-detect';
import type { DetectedMidiNote } from '../audio/midi-encoder';

interface AiSheetScoreSvgProps {
  notes: readonly DetectedMidiNote[];
  barChords: readonly DetectedBarChord[];
  bpm: number;
  startBarIndex: number;
  barsPerPage?: number;
  barDurationSec: number;
  playheadBarOffsetSec: number | null;
}

const STEP_MAP: Record<string, number> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

/**
 * Определяет ключ партитуры по медианной высоте нот: скрипичный со сдвигом 8 вниз или басовый.
 */
function detectScoreClef(notes: readonly DetectedMidiNote[]): 'treble8vb' | 'bass' {
  if (notes.length === 0) return 'treble8vb';
  const sortedPitches = notes.map((n) => n.pitchMidi).sort((a, b) => a - b);
  const medianMidi = sortedPitches.at(Math.floor(sortedPitches.length / 2)) ?? 60;
  return medianMidi < 48 ? 'bass' : 'treble8vb';
}

/**
 * Переводит MIDI-высоту в диатоническую ступень относительно нижней линейки нотного стана.
 */
function midiToStaffStep(
  midi: number,
  clef: 'treble8vb' | 'bass',
): { step: number; isSharp: boolean } {
  const writtenMidi = clef === 'treble8vb' ? midi + 12 : midi;
  const noteName = Note.fromMidiSharps(writtenMidi);
  const match = noteName.match(/^([A-G])(#?)(-?\d+)$/);
  if (!match) {
    return { step: 0, isSharp: false };
  }
  const letter = match[1] ?? 'E';
  const isSharp = match[2] === '#';
  const octave = Number(match[3] ?? 4);
  const absStep = octave * 7 + (STEP_MAP[letter] ?? 0);
  const bottomLineStep = clef === 'treble8vb' ? 30 : 18;
  return { step: absStep - bottomLineStep, isSharp };
}

/**
 * Отрисовывает 4 крупных такта партитуры в стиле MuseScore.
 */
export function AiSheetScoreSvg({
  notes,
  barChords,
  bpm,
  startBarIndex,
  barsPerPage = 4,
  barDurationSec,
  playheadBarOffsetSec,
}: AiSheetScoreSvgProps): ReactNode {
  const width = 660;
  const lineGap = 11;
  const clefAreaW = 84;
  const rightPad = 14;
  const usableW = width - clefAreaW - rightPad;
  const barW = usableW / barsPerPage;
  const beatSec = barDurationSec / 4;
  const clef = detectScoreClef(notes);

  // Фиксированная высота SVG с запасом сверху под высокие ноты и названия аккордов, чтобы окно не скакало
  const staffTopY = 92;
  const staffBottomY = staffTopY + 4 * lineGap;
  const height = 228;

  const getStepY = (step: number): number => staffBottomY - step * (lineGap / 2);

  return (
    <div className="w-full overflow-x-auto rounded border border-border-subtle bg-[#fafafa] text-[#18181b]">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none block"
      >
        {/* Темп над ключом и размером на первой странице (без пересечения с цифрой 1-го такта) */}
        {startBarIndex === 0 && (
          <g transform="translate(14, 24)">
            <ellipse cx="0" cy="0" rx="5.2" ry="3.6" transform="rotate(-18)" fill="#18181b" />
            <line x1="4.4" y1="0" x2="4.4" y2="-16" stroke="#18181b" strokeWidth="1.7" />
            <text x="12" y="3" fontFamily="serif" fontSize="16" fontWeight="bold" fill="#18181b">
              = {Math.round(bpm)}
            </text>
          </g>
        )}

        {/* 5 линеек нотного стана */}
        {Array.of(0, 1, 2, 3, 4).map((lineIdx) => {
          const y = staffTopY + lineIdx * lineGap;
          return (
            <line
              key={`staff-line-${lineIdx}`}
              x1={8}
              y1={y}
              x2={width - rightPad}
              y2={y}
              stroke="#18181b"
              strokeWidth={1.25}
            />
          );
        })}

        {/* Скрипичный (8vb) или басовый ключ и размер 4/4 */}
        {clef === 'treble8vb' ? (
          <>
            <text x={11} y={staffBottomY + 7} fontFamily="serif" fontSize="64" fill="#18181b">
              𝄞
            </text>
            <text
              x={27}
              y={staffBottomY + 20}
              fontFamily="serif"
              fontSize="13"
              fontStyle="italic"
              fontWeight="bold"
              fill="#18181b"
            >
              8
            </text>
          </>
        ) : (
          <text
            x={13}
            y={staffTopY + lineGap * 3.15}
            fontFamily="serif"
            fontSize="50"
            fill="#18181b"
          >
            𝄢
          </text>
        )}

        <text
          x={52}
          y={staffTopY + lineGap * 1.65}
          fontFamily="serif"
          fontSize="23"
          fontWeight="bold"
          fill="#18181b"
        >
          4
        </text>
        <text
          x={52}
          y={staffTopY + lineGap * 3.65}
          fontFamily="serif"
          fontSize="23"
          fontWeight="bold"
          fill="#18181b"
        >
          4
        </text>

        {/* Отрисовка 4 крупных тактов текущей страницы */}
        {Array.from({ length: barsPerPage }, (_, localBarIdx) => {
          const globalBarIdx = startBarIndex + localBarIdx;
          const barX = clefAreaW + localBarIdx * barW;
          const barStartSec = globalBarIdx * barDurationSec;
          const barEndSec = barStartSec + barDurationSec;

          const barNotes = notes.filter(
            (n) => n.startTimeSec >= barStartSec - 0.01 && n.startTimeSec < barEndSec - 0.01,
          );
          const chordsInThisBar = barChords.filter((c) => c.barIndex === globalBarIdx);

          const clusters: DetectedMidiNote[][] = [];
          for (const note of barNotes) {
            const lastCluster = clusters.at(-1);
            const anchor = lastCluster?.at(0);
            if (
              lastCluster &&
              anchor &&
              Math.abs(note.startTimeSec - anchor.startTimeSec) <= 0.045
            ) {
              lastCluster.push(note);
            } else {
              clusters.push(Array.of(note));
            }
          }

          const activeQuarters = new Set<number>();
          for (const note of barNotes) {
            const qStart = Math.floor((note.startTimeSec - barStartSec) / beatSec);
            const qEnd = Math.floor(
              (Math.min(barEndSec - 0.01, note.startTimeSec + note.durationSec) - barStartSec) /
                beatSec,
            );
            for (let q = Math.max(0, qStart); q <= Math.min(3, qEnd); q += 1) {
              activeQuarters.add(q);
            }
          }

          let lastDrawnChordX = -999;

          return (
            <g key={`bar-${globalBarIdx}`}>
              {/* Номер такта всегда выше добавочных линеек высоких нот */}
              <text
                x={barX + 3}
                y={Math.min(staffTopY - 22, 16)}
                fontFamily="sans-serif"
                fontSize="11"
                fontStyle="italic"
                fill="#52525b"
              >
                {globalBarIdx + 1}
              </text>

              {/* Названия аккордов строго над местом 3+ нот и выше самого верхнего кружочка ноты */}
              {chordsInThisBar.map((ch, chIdx) => {
                const relRatio = Math.max(
                  0,
                  Math.min(0.85, (ch.timeSec - barStartSec) / barDurationSec),
                );
                const rawX = barX + 20 + relRatio * (barW - 30);
                const chordX = Math.max(rawX, lastDrawnChordX + 66);
                if (chordX > barX + barW - 14) return null;
                lastDrawnChordX = chordX;

                let highestYInBar = staffTopY - 14;
                for (const bn of barNotes) {
                  const { step } = midiToStaffStep(bn.pitchMidi, clef);
                  const ny = getStepY(step);
                  const topVisualY = ny - 34;
                  if (topVisualY < highestYInBar) highestYInBar = topVisualY;
                }
                const chordLabelY = Math.max(20, Math.min(staffTopY - 32, highestYInBar - 10));

                return (
                  <text
                    key={`bar-ch-${globalBarIdx}-${chIdx}`}
                    x={chordX}
                    y={chordLabelY}
                    textAnchor="middle"
                    fontFamily="sans-serif"
                    fontSize="19"
                    fontWeight="bold"
                    fill="#0369a1"
                  >
                    {ch.symbol}
                  </text>
                );
              })}

              {/* Правая тактовая черта */}
              <line
                x1={barX + barW}
                y1={staffTopY}
                x2={barX + barW}
                y2={staffBottomY}
                stroke="#18181b"
                strokeWidth={1.35}
              />

              {/* Паузы в пустых четвертях такта */}
              {Array.of(0, 1, 2, 3).map((qIdx) => {
                if (activeQuarters.has(qIdx)) return null;
                const restX = barX + 14 + ((qIdx + 0.35) / 4) * (barW - 22);
                return (
                  <text
                    key={`rest-${globalBarIdx}-${qIdx}`}
                    x={restX}
                    y={staffTopY + lineGap * 2.6}
                    fontFamily="serif"
                    fontSize="26"
                    fill="#27272a"
                  >
                    𝄽
                  </text>
                );
              })}

              {/* Предварительный расчёт геометрии кластеров нот такта по верхней ноте мелодии */}
              {(() => {
                const geomClusters = clusters
                  .map((cluster) => {
                    const first = cluster.at(0);
                    if (!first) return null;

                    const relRatio = Math.max(
                      0,
                      Math.min(0.96, (first.startTimeSec - barStartSec) / barDurationSec),
                    );
                    const noteX = barX + relRatio * barW;

                    const sortedByPitch = [...cluster].sort((a, b) => a.pitchMidi - b.pitchMidi);
                    const topMelodyNote = sortedByPitch.at(-1) ?? first;
                    const beatsLen = topMelodyNote.durationSec / beatSec;

                    const isWholeOrHalf = beatsLen >= 1.85;
                    const isDotted =
                      (beatsLen >= 1.38 && beatsLen < 1.85) ||
                      (beatsLen >= 0.68 && beatsLen < 0.88);
                    const isEighthOrShorter = beatsLen < 0.68;
                    const isSixteenth = beatsLen < 0.36;

                    const mapped = sortedByPitch.map((n) => {
                      const noteBeats = n.durationSec / beatSec;
                      return {
                        ...midiToStaffStep(n.pitchMidi, clef),
                        midi: n.pitchMidi,
                        noteIsWholeOrHalf: noteBeats >= 1.85,
                      };
                    });

                    const minStep = mapped.at(0)?.step ?? 0;
                    const maxStep = mapped.at(-1)?.step ?? 0;
                    const avgStep = (minStep + maxStep) / 2;
                    const stemUp = avgStep < 4;

                    const stemStartY = stemUp ? getStepY(minStep) : getStepY(maxStep);
                    const stemEndY = stemUp ? getStepY(maxStep) - 32 : getStepY(minStep) + 32;
                    const stemX = stemUp ? noteX + 5.2 : noteX - 5.2;

                    return {
                      first,
                      noteX,
                      beatsLen,
                      isWholeOrHalf,
                      isDotted,
                      isEighthOrShorter,
                      isSixteenth,
                      mapped,
                      stemUp,
                      stemStartY,
                      stemEndY,
                      stemX,
                    };
                  })
                  .filter((item): item is NonNullable<typeof item> => item !== null);

                // Формируем единые группы вязки (до 4 восьмых/шестнадцатых нот), чтобы ребро было одной прямой линией
                const beamGroups: Array<{
                  indices: number[];
                  stemUp: boolean;
                  yStart: number;
                  yEnd: number;
                  xStart: number;
                  xEnd: number;
                  allSixteenth: boolean;
                }> = [];

                let idx = 0;
                while (idx < geomClusters.length) {
                  const cur = geomClusters[idx];
                  if (!cur?.isEighthOrShorter) {
                    idx += 1;
                    continue;
                  }

                  const groupIndices = Array.of(idx);
                  while (groupIndices.length < 4 && idx + 1 < geomClusters.length) {
                    const prev = geomClusters[idx];
                    const next = geomClusters[idx + 1];
                    if (
                      !prev ||
                      !next?.isEighthOrShorter ||
                      next.first.startTimeSec - prev.first.startTimeSec > beatSec * 0.65 ||
                      next.noteX - prev.noteX < 8 ||
                      next.noteX - prev.noteX > 44
                    ) {
                      break;
                    }
                    idx += 1;
                    groupIndices.push(idx);
                  }

                  if (groupIndices.length >= 2) {
                    const items = groupIndices
                      .map((gi) => geomClusters[gi])
                      .filter((it): it is NonNullable<typeof it> => it !== undefined);

                    const allSteps = items.flatMap((it) => it.mapped.map((m) => m.step));
                    const meanStep =
                      allSteps.reduce((acc, s) => acc + s, 0) / Math.max(1, allSteps.length);
                    const groupStemUp = meanStep < 4;

                    const firstItem = items.at(0);
                    const lastItem = items.at(-1);
                    if (firstItem && lastItem) {
                      const xStart = groupStemUp ? firstItem.noteX + 5.2 : firstItem.noteX - 5.2;
                      const xEnd = groupStemUp ? lastItem.noteX + 5.2 : lastItem.noteX - 5.2;

                      if (groupStemUp) {
                        const highestHeadY = Math.min(
                          ...items.map((it) => getStepY(it.mapped.at(-1)?.step ?? 0)),
                        );
                        const rawSlope =
                          getStepY(lastItem.mapped.at(-1)?.step ?? 0) -
                          getStepY(firstItem.mapped.at(-1)?.step ?? 0);
                        const clampedSlope = Math.max(-6, Math.min(6, rawSlope * 0.35));
                        const baseBeamY = highestHeadY - 30;
                        const yStart = clampedSlope > 0 ? baseBeamY : baseBeamY - clampedSlope;
                        const yEnd = clampedSlope > 0 ? baseBeamY + clampedSlope : baseBeamY;

                        beamGroups.push({
                          indices: groupIndices,
                          stemUp: true,
                          yStart,
                          yEnd,
                          xStart,
                          xEnd,
                          allSixteenth: items.every((it) => it.isSixteenth),
                        });
                      } else {
                        const lowestHeadY = Math.max(
                          ...items.map((it) => getStepY(it.mapped.at(0)?.step ?? 0)),
                        );
                        const rawSlope =
                          getStepY(lastItem.mapped.at(0)?.step ?? 0) -
                          getStepY(firstItem.mapped.at(0)?.step ?? 0);
                        const clampedSlope = Math.max(-6, Math.min(6, rawSlope * 0.35));
                        const baseBeamY = lowestHeadY + 30;
                        const yStart = clampedSlope > 0 ? baseBeamY - clampedSlope : baseBeamY;
                        const yEnd = clampedSlope > 0 ? baseBeamY : baseBeamY + clampedSlope;

                        beamGroups.push({
                          indices: groupIndices,
                          stemUp: false,
                          yStart,
                          yEnd,
                          xStart,
                          xEnd,
                          allSixteenth: items.every((it) => it.isSixteenth),
                        });
                      }
                    }
                  }
                  idx += 1;
                }

                return (
                  <>
                    {geomClusters.map((g, cIdx) => {
                      const activeBeam = beamGroups.find((bg) => bg.indices.includes(cIdx));
                      const hasBeam = activeBeam !== undefined;
                      const stemUp = activeBeam ? activeBeam.stemUp : g.stemUp;
                      const stemX = stemUp ? g.noteX + 5.2 : g.noteX - 5.2;
                      const minStep = g.mapped.at(0)?.step ?? 0;
                      const maxStep = g.mapped.at(-1)?.step ?? 0;
                      const stemStartY = stemUp ? getStepY(minStep) : getStepY(maxStep);

                      let stemEndY = stemUp ? getStepY(maxStep) - 32 : getStepY(minStep) + 32;
                      if (activeBeam && activeBeam.xEnd > activeBeam.xStart) {
                        const t =
                          (stemX - activeBeam.xStart) / (activeBeam.xEnd - activeBeam.xStart);
                        stemEndY = activeBeam.yStart + t * (activeBeam.yEnd - activeBeam.yStart);
                      }

                      return (
                        <g key={`cluster-${globalBarIdx}-${cIdx}`}>
                          {(g.beatsLen < 3.4 || g.mapped.length > 1) && (
                            <line
                              x1={stemX}
                              y1={stemStartY}
                              x2={stemX}
                              y2={stemEndY}
                              stroke="#18181b"
                              strokeWidth={1.45}
                            />
                          )}

                          {/* Одиночный флажок, если восьмая/шестнадцатая нота не входит в группу вязки */}
                          {g.isEighthOrShorter && !hasBeam && (
                            <path
                              d={
                                stemUp
                                  ? `M ${stemX} ${stemEndY} Q ${stemX + 9} ${stemEndY + 7} ${stemX + 5.5} ${stemEndY + 18}`
                                  : `M ${stemX} ${stemEndY} Q ${stemX + 9} ${stemEndY - 7} ${stemX + 5.5} ${stemEndY - 18}`
                              }
                              fill="none"
                              stroke="#18181b"
                              strokeWidth={1.7}
                            />
                          )}
                          {g.isSixteenth && !hasBeam && (
                            <path
                              d={
                                stemUp
                                  ? `M ${stemX} ${stemEndY + 7} Q ${stemX + 9} ${stemEndY + 14} ${stemX + 5.5} ${stemEndY + 25}`
                                  : `M ${stemX} ${stemEndY - 7} Q ${stemX + 9} ${stemEndY - 14} ${stemX + 5.5} ${stemEndY - 25}`
                              }
                              fill="none"
                              stroke="#18181b"
                              strokeWidth={1.7}
                            />
                          )}

                          {g.mapped.map((item, nIdx) => {
                            const ny = getStepY(item.step);
                            const ledgerSteps: number[] = [];
                            for (let s = -2; s >= item.step; s -= 2) ledgerSteps.push(s);
                            for (let s = 10; s <= item.step; s += 2) ledgerSteps.push(s);

                            return (
                              <g key={`nh-${globalBarIdx}-${cIdx}-${nIdx}`}>
                                {ledgerSteps.map((ls) => (
                                  <line
                                    key={`ledger-${ls}`}
                                    x1={g.noteX - 10}
                                    y1={getStepY(ls)}
                                    x2={g.noteX + 10}
                                    y2={getStepY(ls)}
                                    stroke="#18181b"
                                    strokeWidth={1.25}
                                  />
                                ))}

                                {item.isSharp && (
                                  <text
                                    x={g.noteX - 14}
                                    y={ny + 5}
                                    fontFamily="serif"
                                    fontSize="15"
                                    fontWeight="bold"
                                    fill="#18181b"
                                  >
                                    ♯
                                  </text>
                                )}

                                <ellipse
                                  cx={g.noteX}
                                  cy={ny}
                                  rx={5.6}
                                  ry={4.1}
                                  transform={`rotate(-18 ${g.noteX} ${ny})`}
                                  fill={item.noteIsWholeOrHalf ? '#fafafa' : '#18181b'}
                                  stroke="#18181b"
                                  strokeWidth={1.6}
                                />

                                {g.isDotted && (
                                  <circle cx={g.noteX + 8.5} cy={ny - 1.5} r={1.8} fill="#18181b" />
                                )}
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}

                    {/* Единые прямые рёбра (вязки) поверх/снизу групп восьмых и шестнадцатых */}
                    {beamGroups.map((bg, bgIdx) => (
                      <g key={`beam-${globalBarIdx}-${bgIdx}`}>
                        <line
                          x1={bg.xStart}
                          y1={bg.yStart}
                          x2={bg.xEnd}
                          y2={bg.yEnd}
                          stroke="#18181b"
                          strokeWidth={3.2}
                        />
                        {bg.allSixteenth && Math.abs(bg.xEnd - bg.xStart) >= 12 && (
                          <line
                            x1={bg.xStart}
                            y1={bg.stemUp ? bg.yStart + 5.5 : bg.yStart - 5.5}
                            x2={bg.xEnd}
                            y2={bg.stemUp ? bg.yEnd + 5.5 : bg.yEnd - 5.5}
                            stroke="#18181b"
                            strokeWidth={3.2}
                          />
                        )}
                      </g>
                    ))}
                  </>
                );
              })()}
            </g>
          );
        })}

        {/* Непрерывный курсор текущего воспроизведения: проходит строго через центр каждой ноты без скачков на тактовых чертах */}
        {playheadBarOffsetSec !== null &&
          playheadBarOffsetSec >= 0 &&
          (() => {
            const totalWindowSec = barsPerPage * barDurationSec;
            const progressRatio = Math.max(
              0,
              Math.min(1, playheadBarOffsetSec / Math.max(0.01, totalWindowSec)),
            );
            const cursorX = clefAreaW + progressRatio * usableW;

            return (
              <line
                x1={cursorX}
                y1={staffTopY - 16}
                x2={cursorX}
                y2={staffBottomY + 16}
                stroke="#e11d48"
                strokeWidth={2.2}
              />
            );
          })()}
      </svg>
    </div>
  );
}
