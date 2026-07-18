import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EventModel, EventParticipantModel, EventPtvScoreModel, EventPtvTimingModel } from '../../../models/event.model';
import { RiderModel } from '../../../models/rider.model';
import { EventService } from '../../../services/event.service';
import { RiderService } from '../../../services/rider.service';
import { LOCAL_TEXT } from '../../../shared/localText';

interface FinalResultRow {
  riderKey: string;
  riderNumberLabel: string;
  riderName: string;
  level: number;
  porScore: number;
  maScore: number;
  ptvScore: number;
  grandTotalScore: number;
  rank: number;
}

interface ParticipantScore {
  participant: EventParticipantModel;
  riderName: string;
  porScore: number;
  maScore: number;
  ptvScore: number;
  grandTotalScore: number;
}

interface FinalResultsLevelGroup {
  level: number;
  individualRows: FinalResultRow[];
  pairRows: FinalResultRow[];
}

@Component({
  selector: 'app-event-results',
  templateUrl: './event-results.component.html',
  styleUrls: ['./event-results.component.css']
})
export class EventResultsComponent implements OnInit {
  local = LOCAL_TEXT;
  loading = true;
  errorMessage = '';
  event: EventModel | null = null;
  resultsByLevel: FinalResultsLevelGroup[] = [];
  private riders: RiderModel[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private eventService: EventService,
    private riderService: RiderService
  ) {}

  async ngOnInit(): Promise<void> {
    const eventId = Number(this.route.snapshot.paramMap.get('id'));
    if (!eventId) {
      this.errorMessage = this.local.eventNotFound;
      this.loading = false;
      return;
    }

    await this.loadResults(eventId);
  }

  goBack(): void {
    this.router.navigate(['/event']);
  }

  winnerBadge(rank: number): string {
    if (rank === 1) {
      return this.local.finalResultsWinnerBadge;
    }

    if (rank === 2) {
      return this.local.finalResultsRunnerUpBadge;
    }

    if (rank === 3) {
      return this.local.finalResultsThirdBadge;
    }

    return '';
  }

  private async loadResults(eventId: number): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const [event, riders, ptvScores, ptvTimings] = await Promise.all([
        this.eventService.getEventById(eventId),
        this.riderService.getRiders(),
        this.eventService.getEventPtvScores(eventId),
        this.eventService.getEventPtvTimings(eventId)
      ]);

      if (!event) {
        this.errorMessage = this.local.eventNotFound;
        return;
      }

      this.event = event;
      this.riders = riders;
      this.resultsByLevel = this.buildResults(event, ptvScores, ptvTimings);
      if (event.participants.length === 0) {
        this.errorMessage = this.local.finalResultsNoParticipants;
      }
    } catch (error) {
      this.errorMessage = this.local.eventLoadError;
      console.error('Load final results error', error);
    } finally {
      this.loading = false;
    }
  }

  private buildResults(event: EventModel, ptvScores: EventPtvScoreModel[], ptvTimings: EventPtvTimingModel[]): FinalResultsLevelGroup[] {
    const riderNameMap = new Map(this.riders.map(item => [item.id, item.name]));
    const ptvScoreTotals = ptvScores.reduce((result, item) => {
      result[item.riderId] = (result[item.riderId] || 0) + item.score;
      return result;
    }, {} as Record<number, number>);

    const ptvTimingTotals = ptvTimings.reduce((result, item) => {
      result[item.riderId] = this.calculateTimingScore(item, event);
      return result;
    }, {} as Record<number, number>);

    const levels = [...new Set(event.participants.map(item => item.level))].sort((a, b) => a - b);
    return levels.map(level => {
      const participantScores = event.participants
        .filter(item => item.level === level)
        .map(participant => this.buildParticipantScore(participant, riderNameMap, event, ptvScoreTotals, ptvTimingTotals));

      const individualRows = this.rankRows(participantScores
        .filter(item => item.participant.classification !== 'Pair')
        .map(item => ({
          riderKey: String(item.participant.riderId),
          riderNumberLabel: String(item.participant.riderNumber),
          riderName: item.riderName,
          level,
          porScore: item.porScore,
          maScore: item.maScore,
          ptvScore: item.ptvScore,
          grandTotalScore: item.grandTotalScore,
          rank: 0
        })));

      const seenPairs = new Set<string>();
      const pairRows = this.rankRows(participantScores
        .filter(item => item.participant.classification === 'Pair' && item.participant.linkedParticipantRiderId)
        .map(item => {
          const pairIds = [item.participant.riderId, item.participant.linkedParticipantRiderId as number].sort((a, b) => a - b);
          const pairKey = pairIds.join('-');
          if (seenPairs.has(pairKey)) {
            return null;
          }
          seenPairs.add(pairKey);

          const pairMembers = participantScores.filter(candidate => pairIds.includes(candidate.participant.riderId));
          const riderNumberLabel = pairMembers
            .map(candidate => candidate.participant.riderNumber)
            .sort((a, b) => a - b)
            .join(' / ');
          const riderName = pairMembers
            .sort((a, b) => a.participant.riderNumber - b.participant.riderNumber)
            .map(candidate => candidate.riderName)
            .join(' / ');
          const porScore = pairMembers.reduce((sum, candidate) => sum + candidate.porScore, 0);
          const maScore = pairMembers.reduce((sum, candidate) => sum + candidate.maScore, 0);
          const ptvScore = pairMembers.reduce((sum, candidate) => sum + candidate.ptvScore, 0);
          const grandTotalScore = pairMembers.reduce((sum, candidate) => sum + candidate.grandTotalScore, 0);

          return {
            riderKey: pairKey,
            riderNumberLabel,
            riderName,
            level,
            porScore,
            maScore,
            ptvScore,
            grandTotalScore,
            rank: 0
          };
        })
        .filter((item): item is FinalResultRow => item !== null));

      return {
        level,
        individualRows,
        pairRows
      };
    });
  }

  private buildParticipantScore(
    participant: EventParticipantModel,
    riderNameMap: Map<number | undefined, string>,
    event: EventModel,
    ptvScoreTotals: Record<number, number>,
    ptvTimingTotals: Record<number, number>
  ): ParticipantScore {
    const porScore = event.phases.includes('POR') ? 10 : 0;
    const maScore = event.phases.includes('MA') ? 10 : 0;
    const ptvScore = (ptvScoreTotals[participant.riderId] || 0) + (ptvTimingTotals[participant.riderId] || 0);
    const grandTotalScore = porScore + maScore + ptvScore;

    return {
      participant,
      riderName: riderNameMap.get(participant.riderId) || this.local.noneValue,
      porScore,
      maScore,
      ptvScore,
      grandTotalScore
    };
  }

  private rankRows(rows: FinalResultRow[]): FinalResultRow[] {
    return rows
      .sort((a, b) => {
        if (b.grandTotalScore !== a.grandTotalScore) {
          return b.grandTotalScore - a.grandTotalScore;
        }
        return a.riderNumberLabel.localeCompare(b.riderNumberLabel, undefined, { numeric: true });
      })
      .map((row, index) => ({
        ...row,
        rank: index + 1
      }));
  }

  private calculateTimingScore(timing: EventPtvTimingModel, event: EventModel): number {
    const participant = event.participants.find(item => item.riderId === timing.riderId);
    if (!participant) {
      return 0;
    }

    const targetSeconds = this.durationToSeconds(String(event.ptvCourseTimings?.[participant.level] ?? '').trim());
    const netSeconds = this.netTimeToSeconds(timing);
    if (targetSeconds === null || netSeconds === null) {
      return 0;
    }

    return Math.min(0, targetSeconds - netSeconds);
  }

  private netTimeToSeconds(timing: EventPtvTimingModel): number | null {
    const startMinutes = this.clockTimeToMinutes(timing.startTime);
    const endMinutes = this.clockTimeToMinutes(timing.endTime);
    if (startMinutes === null || endMinutes === null || endMinutes < startMinutes) {
      return null;
    }

    const holdSeconds = (Array.isArray(timing.holdTimes) ? timing.holdTimes : [])
      .reduce((sum, value) => sum + (this.durationToSeconds(value) ?? 0), 0);

    return Math.max(0, ((endMinutes - startMinutes) * 60) - holdSeconds);
  }

  private clockTimeToMinutes(value: string): number | null {
    const match = String(value ?? '').trim().match(/^(\d{2}):(\d{2})$/);
    if (!match) {
      return null;
    }

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    return (hours * 60) + minutes;
  }

  private durationToSeconds(value: string): number | null {
    const match = String(value ?? '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) {
      return null;
    }

    const minutes = Number(match[1]);
    const seconds = Number(match[2]);
    if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || minutes < 0 || seconds < 0 || seconds > 59) {
      return null;
    }

    return (minutes * 60) + seconds;
  }
}