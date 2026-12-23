// Each selector refers to an actual demo control. No independent simulated forms.
const target=id=>'[data-tour="'+id+'"]';
const field=name=>'dialog [name="'+name+'"]';
const step=(selector,title,text,advance='manual')=>({selector,title,text,advance});
const open=(id,title,text)=>step(target(id),title,text,'open');
const submit=step(target('modal-submit'),'실제 버튼으로 저장','입력 내용을 확인한 뒤 아래 업무 버튼을 누르세요. 오류가 없고 저장에 성공해야 실습이 완료됩니다.','save');
const confirmation=step(target('modal-submit'),'확인 후 실행','확인을 누른 뒤 경고 내용을 읽고 확인 · 실행을 누르세요. 성공하면 다음 실습으로 이동할 수 있습니다.','save');
const modal={
 item:[step(field('id'),'품목 정보 입력','사용하지 않은 품목코드(예: EDU-001)와 품목명을 입력하세요.'),step(field('min'),'안전재고 설정','초기 재고는 0, 안전재고는 5로 입력해 보세요. 다른 값은 기본값으로 두어도 됩니다.'),submit],
 partner:[step(field('name'),'거래처 정보 입력','가상의 거래처명을 입력하고 매입 구분을 선택하세요. 연락처 등은 선택 사항입니다.'),submit],
 in:[step(field('item'),'입고할 품목 선택','입고할 품목을 선택하세요. 방금 등록한 품목도 사용할 수 있습니다.'),step(field('qty'),'입고 수량 입력','수량 10을 입력하세요. 거래처는 필요에 따라 선택합니다.'),submit],
 out:[step(field('item'),'출고할 품목 선택','현재 재고가 충분한 품목을 선택하세요. '),step(field('qty'),'출고 수량 입력','수량 2를 입력하세요. 보유 수량보다 많이 출고할 수 없습니다.'),submit],
 order:[step(field('item'),'발주 정보 입력','품목과 매입 거래처를 선택하세요.'),step(field('qty'),'발주 수량 입력','예를 들어 10개를 입력하세요. 발주 등록만으로는 현재 재고가 늘지 않습니다.'),submit],
 receive:[confirmation],archive:[confirmation],restore:[confirmation],
 production:[step(field('bom'),'생산할 BOM 선택','기존 BOM을 선택하세요. 보관되지 않은 원재료와 충분한 재고가 필요합니다.'),step(field('qty'),'생산 수량 입력','수량 1을 입력하고 아래 소요 자재 표의 필요 수량과 현재 재고를 확인하세요.'),submit],
};
const base={
 item:[open('item','품목 등록 시작','화살표가 가리키는 품목 등록 버튼을 클릭하세요.')],
 partner:[open('partner','거래처 등록 시작','거래처 등록 버튼을 클릭하세요.')],
 in:[open('in','입고 시작','입고 등록을 눌러 재고를 늘려 보세요.')],
 out:[open('out','출고 시작','출고 등록을 눌러 재고를 줄여 보세요.')],
 order:[open('order','발주 시작','발주 등록 버튼을 클릭하세요.')],
 receive:[open('receive','발주 입고 처리','발주완료 주문의 입고 처리 버튼을 클릭하세요.')],
 archive:[open('archive','품목 보관','재고 또는 이력이 있는 품목의 보관 버튼을 눌러 보세요. 삭제하지 않습니다.')],
 restore:[open('restore','보관 품목 복원','보관함에서 품목의 복원 버튼을 클릭하세요.')],
 production:[open('production','생산 등록','생산 등록 버튼을 눌러 기존 BOM으로 실습하세요.')],
 import:[step(target('import-template'),'실습 양식 다운로드','양식을 다운로드하면 예제 품목이 포함된 CSV 파일을 받을 수 있습니다.','click'),step(target('import-file'),'컴퓨터에서 파일 선택','다운로드한 CSV를 선택하세요. 검증에 성공하면 자동으로 다음 안내가 표시됩니다.','wait'),step(target('import-submit'),'미리보기 확인 및 등록','검증된 품목 등록 버튼을 클릭해 저장을 완료하세요.','save')],
 report:[step(target('report-inventory'),'재고 현황','재고 현황 탭을 눌러 수량과 평가액을 확인하세요.','click'),step(target('report-reorder'),'부족 재고 · 발주 제안','안전재고와 미입고 수량을 반영한 발주 권장량을 확인하세요.','click'),step(target('report-movements'),'입출고 기간 조회','입출고 기록과 조회 기간을 확인하세요.','click'),step(target('report-download'),'보고서 CSV 다운로드','CSV 다운로드를 눌러 내보내세요. 조회 결과가 없으면 다음 버튼을 사용하세요.','click'),step(target('report-confirm'),'보고서 실습 완료','확인한 내용을 바탕으로 실습 확인 버튼을 눌러 완료하세요.','save')],
};
export const expectedModal={item:'품목 등록',partner:'거래처 등록',in:'입고 등록',out:'출고 등록',order:'발주 등록',receive:'발주 입고 처리',archive:'품목 보관',restore:'품목 복원',production:'생산 등록'};
export function guideSteps(action,modalTitle,hasPreview){
 if(modalTitle)return modalTitle===expectedModal[action]?modal[action]||[]:[];
 if(action==='import'&&hasPreview)return [base.import[2]];
 return base[action]||[];
}
