const academyCalendar = {
  "version": 13,
  "name": "North America · Academy System",
  "profiles": [
    {
      "id": "na-academy",
      "name": "North America · Academy System",
      "mode": "single",
      "from": 1900,
      "to": 9999,
      "nodes": [
        {
          "id": "start",
          "type": "start",
          "x": 40,
          "y": 40
        },
        {
          "id": "summer",
          "type": "summer",
          "x": 295,
          "y": 40
        },
        {
          "id": "summer-schedule",
          "type": "roundRobin",
          "x": 550,
          "y": 40,
          "rounds": 2,
          "scope": "division",
          "conference": null
        },
        {
          "id": "summerPlayoffs",
          "type": "summerPlayoffs",
          "x": 295,
          "y": 214,
          "replaceNative": true,
          "extraTournament": {
            "competitionId": "senior-championship",
            "name": "NA Senior Championship",
            "plan": {
              "version": 1,
              "stages": [
                {
                  "type": "singleElimination",
                  "bestOf": 5,
                  "advance": 1,
                  "thirdPlace": true
                }
              ]
            },
            "selection": {
              "scope": "pool",
              "limit": 6,
              "perConference": 0,
              "sources": [
                {
                  "scope": "conference",
                  "conference": 0,
                  "division": 0,
                  "take": 6
                }
              ]
            },
            "prestige": 2,
            "prizes": [
              44000,
              20000,
              9600,
              6400
            ]
          }
        },
        {
          "id": "awards",
          "type": "awards",
          "x": 550,
          "y": 214
        },
        {
          "id": "resign",
          "type": "resign",
          "x": 40,
          "y": 388
        },
        {
          "id": "freeAgency",
          "type": "freeAgency",
          "x": 295,
          "y": 388,
          "days": 30
        },
        {
          "id": "end",
          "type": "end",
          "x": 550,
          "y": 388
        },
        {
          "id": "academy-championship",
          "type": "competition",
          "x": 40,
          "y": 214,
          "extraTournament": {
            "competitionId": "academy-championship",
            "name": "NA Academy Championship",
            "plan": {
              "version": 1,
              "stages": [
                {
                  "type": "singleElimination",
                  "bestOf": 5,
                  "advance": 1,
                  "thirdPlace": true
                }
              ]
            },
            "selection": {
              "scope": "pool",
              "limit": 6,
              "perConference": 0,
              "sources": [
                {
                  "scope": "conference",
                  "conference": 0,
                  "division": 1,
                  "take": 6
                }
              ]
            },
            "prestige": 1,
            "prizes": [
              12000,
              5000,
              2000,
              1000
            ]
          }
        }
      ],
      "edges": [
        {
          "from": "start",
          "to": "summer"
        },
        {
          "from": "summer",
          "to": "summer-schedule"
        },
        {
          "from": "summerPlayoffs",
          "to": "awards"
        },
        {
          "from": "awards",
          "to": "resign"
        },
        {
          "from": "resign",
          "to": "freeAgency"
        },
        {
          "from": "freeAgency",
          "to": "end"
        },
        {
          "from": "summer-schedule",
          "to": "academy-championship"
        },
        {
          "from": "academy-championship",
          "to": "summerPlayoffs"
        }
      ],
      "leagueDesign": {
        "version": 1,
        "conferences": [
          {
            "cid": 0,
            "name": "North America",
            "code": "NA-LCS"
          }
        ],
        "tiers": [
          {
            "id": 1,
            "name": "Senior",
            "level": 1
          },
          {
            "id": 2,
            "name": "Academy",
            "level": 2
          }
        ],
        "divisions": [
          {
            "did": 0,
            "cid": 0,
            "name": "NA Senior League",
            "tier": 1
          },
          {
            "did": 1,
            "cid": 0,
            "name": "NA Academy League",
            "tier": 2
          }
        ],
        "teams": [
          {
            "tid": 0,
            "did": 0,
            "name": "Senior Club 1",
            "abbrev": "S1"
          },
          {
            "tid": 1,
            "did": 0,
            "name": "Senior Club 2",
            "abbrev": "S2"
          },
          {
            "tid": 2,
            "did": 0,
            "name": "Senior Club 3",
            "abbrev": "S3"
          },
          {
            "tid": 3,
            "did": 0,
            "name": "Senior Club 4",
            "abbrev": "S4"
          },
          {
            "tid": 4,
            "did": 0,
            "name": "Senior Club 5",
            "abbrev": "S5"
          },
          {
            "tid": 5,
            "did": 0,
            "name": "Senior Club 6",
            "abbrev": "S6"
          },
          {
            "tid": 6,
            "did": 0,
            "name": "Senior Club 7",
            "abbrev": "S7"
          },
          {
            "tid": 7,
            "did": 0,
            "name": "Senior Club 8",
            "abbrev": "S8"
          },
          {
            "tid": 8,
            "did": 0,
            "name": "Senior Club 9",
            "abbrev": "S9"
          },
          {
            "tid": 9,
            "did": 0,
            "name": "Senior Club 10",
            "abbrev": "S10"
          },
          {
            "tid": 10,
            "did": 1,
            "name": "Academy Club 1",
            "abbrev": "A1",
            "parentTid": 0
          },
          {
            "tid": 11,
            "did": 1,
            "name": "Academy Club 2",
            "abbrev": "A2",
            "parentTid": 1
          },
          {
            "tid": 12,
            "did": 1,
            "name": "Academy Club 3",
            "abbrev": "A3",
            "parentTid": 2
          },
          {
            "tid": 13,
            "did": 1,
            "name": "Academy Club 4",
            "abbrev": "A4",
            "parentTid": 3
          },
          {
            "tid": 14,
            "did": 1,
            "name": "Academy Club 5",
            "abbrev": "A5",
            "parentTid": 4
          },
          {
            "tid": 15,
            "did": 1,
            "name": "Academy Club 6",
            "abbrev": "A6",
            "parentTid": 5
          },
          {
            "tid": 16,
            "did": 1,
            "name": "Academy Club 7",
            "abbrev": "A7",
            "parentTid": 6
          },
          {
            "tid": 17,
            "did": 1,
            "name": "Academy Club 8",
            "abbrev": "A8",
            "parentTid": 7
          },
          {
            "tid": 18,
            "did": 1,
            "name": "Academy Club 9",
            "abbrev": "A9",
            "parentTid": 8
          },
          {
            "tid": 19,
            "did": 1,
            "name": "Academy Club 10",
            "abbrev": "A10",
            "parentTid": 9
          }
        ],
        "movement": []
      }
    }
  ],
  "modularOnly": true,
  "matchEngineVersion": 3
};
