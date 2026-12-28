create or replace table innings as
select match_id, innings_no, team, opponent, sum(runs)::int runs, sum(wickets)::int wickets,
sum(legal)::int balls from deliveries group by all;

create or replace table batting_performances as
with bat as (
select match_id, innings_no, team, batter as player, sum(bat)::int runs,
sum(faced)::int balls, sum(fours)::int fours, sum(sixes)::int sixes
from deliveries group by all
), outs as (
select match_id, innings_no, team, dismissed as player, 1 as dismissals
from deliveries where dismissed is not null
)
select match_id, innings_no, team, player, coalesce(runs,0) runs, coalesce(balls,0) balls,
coalesce(fours,0) fours, coalesce(sixes,0) sixes, coalesce(dismissals,0) dismissals
from bat full join outs using(match_id, innings_no, team, player);

create or replace table tournament_batting as
select player, team, sum(runs)::int runs, sum(balls)::int balls, sum(fours)::int fours,
sum(sixes)::int sixes, max(runs) highest, sum(dismissals)::int dismissals,
round(sum(runs)/nullif(sum(dismissals),0),2) batting_average,
round(100*sum(runs)/nullif(sum(balls),0),2) strike_rate
from batting_performances group by all order by runs desc;

create or replace table bowling_performances as
select match_id, innings_no, opponent as team, bowler as player, sum(credited)::int wickets,
sum(legal)::int balls, sum(conceded)::int conceded from deliveries group by all;

create or replace table tournament_bowling as
select player, team, sum(wickets)::int wickets, sum(balls)::int balls,
sum(conceded)::int conceded, round(6*sum(conceded)/nullif(sum(balls),0),2) economy,
round(sum(conceded)/nullif(sum(wickets),0),2) bowling_average
from bowling_performances group by all order by wickets desc;

create or replace table standings as
with league as (
select team, opponent, runs, if(wickets=10,120,balls) balls, winner
from innings join matches using(match_id) where try_cast(stage as integer) is not null
), batting as (
select team,count(*) played,count(*) filter(team=winner) wins,
6*sum(runs)/sum(balls) scoring from league group by team
), bowling as (
select opponent team,6*sum(runs)/sum(balls) allowed from league group by opponent
)
select team,played,wins,played-wins losses,wins*2 points,round(scoring-allowed,3) nrr
from batting join bowling using(team) order by points desc,nrr desc;
