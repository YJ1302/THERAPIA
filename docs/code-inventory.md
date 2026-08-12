# Appendix A · CBDF code inventory

Auto-generated from `assets/data.js` by `tools/build-inventory.js`. Do not edit by hand.

Clinical strings are reproduced verbatim in Portuguese, as published by COFFITO.
`Ext.` is the number of distinct codes each entry can express: statuses × the product
of the four block cardinalities.

## Summary

| Domain | Prefix | Codes | Expressible |
|---|---|---:|---:|
| Saúde | `S` | 10 | 2,268 |
| Deficiência | `D` | 10 | 51,394 |
| Mobilidade | `M` | 9 | 9,954 |
| Participação | `P` | 7 | 3,584 |
| **Total** | | **36** | **67,200** |

## Saúde (`S`)

10 codes · 2,268 expressible combinations

| Code | Title | Assessment | Statuses | Ext. |
|---|---|---|---:|---:|
| `S01` | Saúde cinético-funcional Neuroperiférica | `risco` | 2 | 324 |
| `S02` | Saúde cinético-funcional Neurocentral | `risco` | 2 | 324 |
| `S03` | Saúde cinético-funcional Musculoesquelético | `risco` | 2 | 324 |
| `S04` | Saúde cinético-funcional Respiratória | `risco` | 2 | 162 |
| `S05` | Saúde cinético-funcional Cardiovascular | `risco` | 2 | 162 |
| `S06` | Saúde cinético-funcional Tegumentar | `risco` | 2 | 324 |
| `S07` | Saúde cinético-funcional Urinária | `risco` | 2 | 162 |
| `S08` | Saúde cinético-funcional Genital | `risco` | 2 | 162 |
| `S09` | Saúde cinético-funcional Digestória | `risco` | 2 | 162 |
| `S10` | Saúde cinético-funcional Metabólica | `risco` | 2 | 162 |

<details><summary>Block axes and qualifier counts</summary>

| Code | Block 1 | Block 2 | Block 3 | Block 4 |
|---|---|---|---|---|
| `S01` | Alteração de função autonômica <sub>(3q)</sub> | Alteração das funções musculares <sub>(3q)</sub> | Alteração das funções sensoriais <sub>(3q)</sub> | Segmento <sub>(6q)</sub> |
| `S02` | Alteração de funções mentais <sub>(3q)</sub> | Alteração de controle de movimento <sub>(3q)</sub> | Alteração das funções musculares <sub>(3q)</sub> | Segmento <sub>(6q)</sub> |
| `S03` | Dor <sub>(3q)</sub> | Alteração das funções musculares <sub>(3q)</sub> | Alteração de mobilidade articular <sub>(3q)</sub> | Segmento <sub>(6q)</sub> |
| `S04` | Alteração de oxigenação <sub>(3q)</sub> | Desconforto respiratório <sub>(3q)</sub> | Alteração de volume de expansão pulmonar <sub>(3q)</sub> | Alteração de força muscular respiratória <sub>(3q)</sub> |
| `S05` | Alteração de capacidade aeróbica <sub>(3q)</sub> | Alteração da função dos vasos <sub>(3q)</sub> | Alteração de fatigabilidade <sub>(3q)</sub> | Alteração de frequência cardíaca <sub>(3q)</sub> |
| `S06` | Alteração da função sensorial <sub>(3q)</sub> | Alteração da mobilidade articular <sub>(3q)</sub> | Risco de dor <sub>(3q)</sub> | Segmento <sub>(6q)</sub> |
| `S07` | Alteração das funções de bexiga <sub>(3q)</sub> | Alteração da função muscular assoalho pélvico <sub>(3q)</sub> | Alteração das funções de sensação urinária <sub>(3q)</sub> | Alteração da função de continência urinária <sub>(3q)</sub> |
| `S08` | Alteração das funções sexuais <sub>(3q)</sub> | Alteração da função muscular assoalho pélvico <sub>(3q)</sub> | Risco de Dor <sub>(3q)</sub> | Alteração das funções de menstruação ou pós-menopausa <sub>(3q)</sub> |
| `S09` | Alteração das funções de defecação <sub>(3q)</sub> | Alteração da função muscular assoalho pélvico <sub>(3q)</sub> | Risco de Dor <sub>(3q)</sub> | Alteração das funções de eliminação fecal <sub>(3q)</sub> |
| `S10` | Alteração da capacidade aeróbica <sub>(3q)</sub> | Alteração da massa corporal <sub>(3q)</sub> | Alteração da gordura corporal <sub>(3q)</sub> | Alteração da massa muscular global <sub>(3q)</sub> |

</details>

## Deficiência (`D`)

10 codes · 51,394 expressible combinations

| Code | Title | Assessment | Statuses | Ext. |
|---|---|---|---:|---:|
| `D01` | Deficiência Cinético-funcional Neuroperiférica | `funcional` | 2 | 1,120 |
| `D02` | Deficiência Cinético-funcional Neurocentral | `funcional` | 5 | 8,575 |
| `D03` | Deficiência Cinético-funcional Musculoesquelética | `estrutural` | 3 | 5,145 |
| `D04` | Deficiência Cinético-funcional Respiratória | `funcional e ou estrutural` | 6 | 8,232 |
| `D05` | Deficiência Cinético-funcional Cardiovascular | `estrutural` | 2 | 1,568 |
| `D06` | Deficiência Cinético-funcional Tegumentar | `funcional e ou estrutural` | 3 | 5,145 |
| `D07` | Deficiência Cinético-funcional Urinária | `funcional` | 3 | 7,203 |
| `D08` | Deficiência Cinético-funcional Genital | `estrutural` | 2 | 4,802 |
| `D09` | Deficiência Cinético-funcional Digestória | `estrutural` | 2 | 4,802 |
| `D10` | Deficiência Cinético-funcional Metabólica | _(empty upstream)_ | 2 | 4,802 |

<details><summary>Block axes and qualifier counts</summary>

| Code | Block 1 | Block 2 | Block 3 | Block 4 |
|---|---|---|---|---|
| `D01` | Função autonômica <sub>(4q)</sub> | Funções musculares <sub>(7q · 16s)</sub> | Funções sensoriais <sub>(4q · 8s)</sub> | Segmento <sub>(5q · 35s)</sub> |
| `D02` | Funções mentais <sub>(7q · 8s)</sub> | Controle de movimento <sub>(7q · 20s)</sub> | Funções musculares <sub>(7q · 16s)</sub> | Segmento <sub>(5q · 31s)</sub> |
| `D03` | Dor <sub>(7q · 8s)</sub> | Mobilidade articular <sub>(7q)</sub> | Funções musculares <sub>(7q · 19s)</sub> | Segmento <sub>(5q · 49s)</sub> |
| `D04` | Oxigenação <sub>(4q · 3s)</sub> | Desconforto respiratório <sub>(7q · 12s)</sub> | Volume de Expansão Pulmonar (VEP) <sub>(7q · 8s)</sub> | Força Muscular Respiratória (FMR) <sub>(7q · 12s)</sub> |
| `D05` | Capacidade Aeróbica <sub>(7q)</sub> | Funções dos vasos <sub>(4q · 7s)</sub> | Fatigabilidade <sub>(7q · 8s)</sub> | Frequência cardíaca <sub>(4q · 4s)</sub> |
| `D06` | Funções sensoriais <sub>(7q)</sub> | Mobilidade articular <sub>(7q)</sub> | Dor <sub>(7q · 8s)</sub> | Segmento <sub>(5q · 49s)</sub> |
| `D07` | Funções de bexiga <sub>(7q)</sub> | Função muscular do assoalho pélvico <sub>(7q · 28s)</sub> | Sensações associadas funções urinárias <sub>(7q · 20s)</sub> | Continência Urinária <sub>(7q · 16s)</sub> |
| `D08` | Funções sexuais <sub>(7q · 20s)</sub> | Função muscular do assoalho pélvico <sub>(7q · 24s)</sub> | Dor <sub>(7q)</sub> | Funções associada a menstruação ou pós-menopausa <sub>(7q · 16s)</sub> |
| `D09` | Funções de defecação-continência fecal ou anal <sub>(7q · 20s)</sub> | Função muscular do assoalho pélvico <sub>(7q · 16s)</sub> | Dor <sub>(7q)</sub> | Funções de eliminação fecal <sub>(7q · 24s)</sub> |
| `D10` | Capacidade Aeróbica <sub>(7q)</sub> | Massa corporal <sub>(7q)</sub> | Gordura corporal <sub>(7q)</sub> | Massa muscular global <sub>(7q)</sub> |

</details>

## Mobilidade (`M`)

9 codes · 9,954 expressible combinations

| Code | Title | Assessment | Statuses | Ext. |
|---|---|---|---:|---:|
| `M01` | Mobilidade para transferências | `cinético-funcional` | 2 | 4,802 |
| `M02` | Mobilidade para manter-se em posições básicas | `cinético-funcional` | 2 | 512 |
| `M03` | Mobilidade para manter-se em posições avançadas | `cinético-funcional` | 2 | 512 |
| `M04` | Mobilidade para locomoção/deslocamento básico | `cinético-funcional` | 2 | 1,568 |
| `M05` | Mobilidade para locomoção/deslocamento avançado | `cinético-funcional` | 2 | 512 |
| `M06` | Mobilidade para locomoção com cadeira de rodas | `cinético-funcional` | 2 | 512 |
| `M07` | Mobilidade para atividades básicas com MS ou MMSS | `cinético-funcional` | 2 | 512 |
| `M08` | Mobilidade para atividades avançadas com MS ou MMSS | `cinético-funcional` | 2 | 512 |
| `M09` | Mobilidade para atividades ligadas ao desenvolvimento neuropsicomotor | `cinético-funcional` | 2 | 512 |

<details><summary>Block axes and qualifier counts</summary>

| Code | Block 1 | Block 2 | Block 3 | Block 4 |
|---|---|---|---|---|
| `M01` | Deitado para sentado <sub>(7q)</sub> | Sentado para ortostase <sub>(7q)</sub> | Ortostase para agachado e/ou ajoelhado <sub>(7q)</sub> | Sentado para dispositivos móveis <sub>(7q)</sub> |
| `M02` | Manter-se sentado com apoio <sub>(4q · 2s)</sub> | Manter-se sentado sem apoio <sub>(4q · 2s)</sub> | Manter-se em ortostase com apoio unilateral <sub>(4q · 2s)</sub> | Manter-se em ortostase com apoio bilateral <sub>(4q · 2s)</sub> |
| `M03` | Manter-se ajoelhado <sub>(4q · 2s)</sub> | Manter-se agachado <sub>(4q · 2s)</sub> | Manter-se em quatro apoios <sub>(4q · 2s)</sub> | Manter-se em inclinação de tronco <sub>(4q · 2s)</sub> |
| `M04` | Deambulação curtas distâncias <sub>(7q)</sub> | Deambulação longas distâncias <sub>(4q · 2s)</sub> | Velocidade de marcha <sub>(7q)</sub> | Subir e descer escadas e/ou rampas <sub>(4q · 2s)</sub> |
| `M05` | Correr em linha reta <sub>(4q · 2s)</sub> | Correr com mudança de direção e obstáculos <sub>(4q · 2s)</sub> | Saltos verticais e/ou horizontais, com apoio bipodal <sub>(4q · 2s)</sub> | Saltos verticais e/ou horizontais, com apoio unipodal <sub>(4q · 2s)</sub> |
| `M06` | Locomoção curtas distâncias <sub>(4q · 2s)</sub> | Locomoção longas distâncias <sub>(4q · 2s)</sub> | Locomoção em rampas <sub>(4q · 2s)</sub> | Locomoção em terrenos irregulares <sub>(4q · 2s)</sub> |
| `M07` | Alcançar <sub>(4q · 2s)</sub> | Pegar <sub>(4q · 2s)</sub> | Puxar <sub>(4q · 2s)</sub> | Empurrar <sub>(4q · 2s)</sub> |
| `M08` | Arremessar e/ou lançar <sub>(4q · 2s)</sub> | Atividades de esforço <sub>(4q · 2s)</sub> | Atividades de precisão <sub>(4q · 2s)</sub> | Atividades repetitivas <sub>(4q · 2s)</sub> |
| `M09` | Sustentar a cabeça <sub>(4q · 2s)</sub> | Rolar para lateral e ventral <sub>(4q · 2s)</sub> | Sentar sem apoio <sub>(4q · 2s)</sub> | Sentar com apoio <sub>(4q · 2s)</sub> |

</details>

## Participação (`P`)

7 codes · 3,584 expressible combinations

| Code | Title | Assessment | Statuses | Ext. |
|---|---|---|---:|---:|
| `P01` | Participação em Atividades de Trabalho | `cinético-funcional` | 2 | 512 |
| `P02` | Participação em Atividades de Levantamento de Peso | `cinético-funcional` | 2 | 512 |
| `P03` | Participação em Atividades na Posição Sentado | `cinético-funcional` | 2 | 512 |
| `P04` | Participação em Atividades na Posição em Pé | `cinético-funcional` | 2 | 512 |
| `P05` | Participação em Atividades Esportivas | `cinético-funcional` | 2 | 512 |
| `P06` | Participação em Atividades Recreacionais | `cinético-funcional` | 2 | 512 |
| `P07` | Participação em Atividades Educacionais, Lazer, Família e Comunidade | `cinético-funcional` | 2 | 512 |

<details><summary>Block axes and qualifier counts</summary>

| Code | Block 1 | Block 2 | Block 3 | Block 4 |
|---|---|---|---|---|
| `P01` | Atividades repetitivas de MMSS <sub>(4q · 2s)</sub> | Atividades repetitivas de MMII <sub>(4q · 2s)</sub> | Atividades para permanecer agachado <sub>(4q · 2s)</sub> | Atividades para permanecer ajoelhado <sub>(4q · 2s)</sub> |
| `P02` | Levantar peso até 3 Kg <sub>(4q · 2s)</sub> | Levantar peso acima de 3 até 20 Kg <sub>(4q · 2s)</sub> | Levantar peso acima de 20 até 23 Kg <sub>(4q · 2s)</sub> | Levantar peso acima de 23 Kg <sub>(4q · 2s)</sub> |
| `P03` | Permanecer continuamente sentado até 1 hora <sub>(4q · 2s)</sub> | Permanecer continuamente sentado até 2 horas <sub>(4q · 2s)</sub> | Permanecer continuamente sentado até 4 horas <sub>(4q · 2s)</sub> | Permanecer continuamente sentado acima de 4 horas <sub>(4q · 2s)</sub> |
| `P04` | Permanecer continuamente em pé até 1 hora <sub>(4q · 2s)</sub> | Permanecer continuamente em pé até 2 horas <sub>(4q · 2s)</sub> | Permanecer continuamente em pé até 4 horas <sub>(4q · 2s)</sub> | Permanecer continuamente em pé acima de 4 horas <sub>(4q · 2s)</sub> |
| `P05` | Atividade individual <sub>(4q · 2s)</sub> | Atividade coletiva <sub>(4q · 2s)</sub> | Atividade de baixa intensidade/frequência/volume <sub>(4q · 2s)</sub> | Atividade de alta intensidade/frequência/volume <sub>(4q · 2s)</sub> |
| `P06` | Atividade individual <sub>(4q · 2s)</sub> | Atividade coletiva <sub>(4q · 2s)</sub> | Atividade de baixa intensidade/frequência/volume <sub>(4q · 2s)</sub> | Atividade de alta intensidade/frequência/volume <sub>(4q · 2s)</sub> |
| `P07` | Atividades de lazer <sub>(4q · 2s)</sub> | Atividades comunitárias <sub>(4q · 2s)</sub> | Atividades de educação <sub>(4q · 2s)</sub> | Atividades familires <sub>(4q · 2s)</sub> |

</details>
